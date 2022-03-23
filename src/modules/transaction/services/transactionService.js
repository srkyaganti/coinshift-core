const { define } = require('src/containerHelper');
const xss = require('xss');
const { Web3Adapter } = require('contract-proxy-kit');
const { omit } = require('ramda');

module.exports = define(
  'transactionService',
  ({
    accountService,
    config,
    eventService,
    userAccountOrgUtilService,
    tokenPricesService,
    entityTaggingService,
    transactionUserService,
    transactionOperationService,
    transactionRepository,
    transactionDecorator: { transaction },
    gnosisService,
    CustomError,
    constants: { RUNTIME_ERROR, TRANSACTION, networkTypes, sequelizeSearch, events },
    logger,
    networkTokenService,
    web3Listener,
    web3,
    utils,
  }) => {
    const eligibleOwnerManagementOperations = [
      TRANSACTION.OPERATIONS.ADD_OWNER,
      TRANSACTION.OPERATIONS.ADD_OWNER_WITH_THRESHOLD,
      TRANSACTION.OPERATIONS.REMOVE_OWNER,
      TRANSACTION.OPERATIONS.REPLACE_OWNER,
      TRANSACTION.OPERATIONS.CHANGE_THRESHOLD,
    ];

    const decorateTransferOperations = async ({ networkId, operations }) => {
      if (operations.length === 0) {
        return [];
      }
      const tokenAddresses = operations.map(({ tokenAddress }) => tokenAddress);
      // TODO: validate if tokens exist in our database;
      const tokens = await networkTokenService.findAllByFilters({ networkType: networkTypes.EVM, networkId, address: tokenAddresses });
      const supportedTokens = Object.fromEntries(tokens.map((token) => [token.address, token]));

      if (tokens.length < tokenAddresses.length) {
        const unsupportedTokens = tokenAddresses.filter((tokenAddress) => Object.prototype.hasOwnProperty.call(supportedTokens, tokenAddress));
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `${unsupportedTokens.join(', ')} tokens are not supported`);
      }
      return operations.map(({ type, to, amount, tokenAddress, groupId }) => ({
        type,
        to,
        amount,
        token: { address: tokenAddress, decimal: supportedTokens[tokenAddress].decimal },
        groupId,
      }));
    };

    const decorateOwnerManagementOperations = async ({ operations }) => {
      if (operations.length === 0) {
        return [];
      }
      if (operations.length > 1) {
        throw new CustomError(
          RUNTIME_ERROR.code,
          RUNTIME_ERROR.status,
          `Only one of ${eligibleOwnerManagementOperations.join(', ')} can be done at a time`
        );
      }
      return operations;
    };

    const decorateOperations = async ({ networkId, operations }) => {
      operations = Array.isArray(operations) ? operations : [operations];
      const transferOperations = await decorateTransferOperations({
        networkId,
        operations: operations.filter(({ type }) => type === TRANSACTION.OPERATIONS.TRANSFER),
      });
      const ownerManagementOperations = await decorateOwnerManagementOperations({
        networkId,
        operations: operations.filter(({ type }) => eligibleOwnerManagementOperations.includes(type)),
      });
      const result = [...transferOperations, ...ownerManagementOperations];
      if (result.length < operations.length) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `unsupported operations are added to the transaction`);
      }
      return result;
    };

    const getTransactionNonce = async ({ account, networkId }) => {
      const { id, accountAddress } = account;
      const count = await transactionRepository.findNonSubmittedTransactionByAccountId(id);
      const nonce = await gnosisService.getTransactionNonce({ safeAddress: accountAddress, networkId });
      return count + nonce;
    };

    const createTransaction = async (data) => {
      const {
        body: { accountId, origin, operations: operationsInput, notes = '', feMetaData },
        user: {
          id: loggedInUserId,
          walletAddress,
          organisation: { id: organisationId },
        },
      } = data;

      const accountDetails = await accountService.findAccountByAccountId(accountId);
      if (!accountDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Account not exist');
      }
      const { networkId, accountAddress } = accountDetails;
      const safeOwnersResult = await gnosisService.getSafeOwners({ requests: [{ safeAddress: accountAddress, networkId }] });
      const { owners } = safeOwnersResult[accountAddress][networkId];
      const operations = await decorateOperations({ networkId, operations: operationsInput });
      logger.info(`Getting signature metadata for account: ${accountId} in networkId ${networkId}`);
      const encodeTransactionActionsSignatureDataResponse = await gnosisService.encodeTransactionActionsSignatureData({
        operations,
        networkId,
        safeAddress: accountDetails.accountAddress,
        accountId,
      });

      const { metadata } = encodeTransactionActionsSignatureDataResponse;
      const {
        input: { nonce },
      } = metadata;
      let { signingData } = encodeTransactionActionsSignatureDataResponse;
      let autoApprovedSignature;

      if (owners.length === 1) {
        const owner = owners[0];
        // (r, s, v) where v is 1 means this signature is approved by the address encoded in value r
        // For a single user, we auto generate the signature without prompting the user
        autoApprovedSignature = web3.web3.eth.abi.encodeParameters(['address', 'uint256', 'uint8'], [owner, 0, 1]);

        const { signingData: execTransactionSigningData } = await gnosisService.encodeExecTransactionCallData({
          operations,
          networkId,
          safeAddress: accountAddress,
          transaction: { metadata },
          transactionUserActions: [{ signingAddress: owner, signature: autoApprovedSignature }],
          owner,
        });

        signingData = execTransactionSigningData;
      }

      const transactionPayload = {
        accountId,
        origin,
        executionPlatform: TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
        direction: TRANSACTION.DIRECTION.OUTGOING,
        executionStatus: TRANSACTION.EXECUTION_STATUS.CREATED,
        notes: xss(notes),
        metadata,
        signingData,
        feMetaData,
        organisationId,
      };

      let transactionId = '';
      await transaction(async () => {
        const transactionInstance = await transactionRepository.create({ ...transactionPayload });
        transactionId = transactionInstance?.id;
        await transactionOperationService.createTransactionOperations({ transactionId, operations });
        owners.length === 1 &&
          (await transactionUserService.createTransactionUser({
            transactionId,
            userId: loggedInUserId,
            signingAddress: walletAddress,
            action: TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE,
            autoApprovedSignature,
          }));
        await accountService.captureNonce({ accountId, nonce });
      })();
      // Get all users of that account and send notification
      return { accountId, transactionId, signingData };
    };

    const captureUserAction = async ({ transactionId, body, loggedInUser }) => {
      const { action, signature, transactionHash } = body;
      const { id: loggedInUserId, walletAddress } = loggedInUser;
      // validations
      let transactionDetails = await transactionRepository.findBy(['id', 'accountId', 'executionStatus', 'signingData', 'metadata'], {
        id: transactionId,
      });
      if (!transactionDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionDetails = transactionDetails.get({ plain: true });
      const accountDetails = await accountService.findAccountByAccountId(transactionDetails.accountId);
      if (!accountDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Account not exist');
      }

      const { accountAddress, networkId } = accountDetails;
      const safeOwnersResult = await gnosisService.getSafeOwners({ requests: [{ safeAddress: accountAddress, networkId }] });
      const { owners } = safeOwnersResult[accountAddress][networkId];
      const currentOwner = owners.filter((owner) => owner === walletAddress);
      if (currentOwner.length === 0) {
        logger.info(`You are not signer or not part of the account`);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You are not signer or not part of the account');
      }
      const currentUserAction = await transactionUserService.getUserActionByUserIdTransactionId(loggedInUserId, transactionDetails.id);
      if (!currentUserAction) {
        // store transaction user action
        const transactionUserAction = {
          transactionId: transactionDetails.id,
          userId: loggedInUserId,
          signingAddress: walletAddress,
          action,
          signature,
        };
        await transactionUserService.createTransactionUser(transactionUserAction);
      } else {
        await transactionUserService.updateTransactionUser({ action, signature }, loggedInUserId, transactionId);
      }
      if (action === TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE || action === TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE) {
        await transactionRepository.update({ executionStatus: TRANSACTION.EXECUTION_STATUS.SUBMITTED, transactionHash }, transactionId);
        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        try {
          const transactionReceipt = await web3Listener.getTransactionReceiptMined({ transactionHash, web3RpcInstance, timeout: 20000 });
          logger.info(`Transaction event for accountId :: ${transactionDetails.accountId} is ${JSON.stringify(transactionReceipt)}`);
          const { gasUsed, effectiveGasPrice } = transactionReceipt;
          const gasPrice = parseInt(effectiveGasPrice, 10);
          const gasUsedBn = web3.web3.utils.toBN(gasUsed);
          const gasPriceBn = web3.web3.utils.toBN(gasPrice);
          const transactionFees = web3.web3.utils.fromWei(gasUsedBn.mul(gasPriceBn), 'ether');
          const transactionFeesNumber = parseFloat(transactionFees);
          const updateTransactionData = {
            executionStatus: TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
            transactionHash,
            transactionFee: transactionFeesNumber,
          };
          await transactionRepository.update(updateTransactionData, transactionId);
          // TODO: publish event for owner management
          // await eventService.publishAppEvent([events.OWNER_OPERATION], captureTransactionAction);
        } catch (error) {
          logger.error(`Error while getting hash from blockchain for transactionId ${transactionId}`, error);
          const updateTransactionData = { executionStatus: TRANSACTION.EXECUTION_STATUS.FAILED, transactionHash };
          await transactionRepository.update(updateTransactionData, transactionId);
        }
      }
      // Send notification to user
    };

    const _generateSigninData = async (data) => {
      const { userActions, currentOwnerSigningAddress, networkId, accountAddress, metadata, signingData, confirmationStep } = data;
      let isSignatureAlreadyTaken = false;
      const sanitizedUserActions = [];
      for (const userAction of userActions) {
        if (currentOwnerSigningAddress === userAction.user.walletAddress && userAction.signature !== null) {
          isSignatureAlreadyTaken = true;
        }
        if (!!userAction.signature) {
          sanitizedUserActions.push({ signingAddress: userAction.user.walletAddress, signature: userAction.signature });
        }
      }
      if (!isSignatureAlreadyTaken) {
        logger.info(`currentOwnerSigningAddress :: ${currentOwnerSigningAddress}`);
        // verify this logic with Sri
        const web3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        const ethLibAdapter = new Web3Adapter({ web3: web3Instance });
        const autoApprovedSignature = ethLibAdapter.abiEncodePacked(
          { type: 'uint256', value: currentOwnerSigningAddress }, // r
          { type: 'uint256', value: 0 }, // s
          { type: 'uint8', value: 1 } // v
        );
        logger.info(`AutoApprovedSignature for ${currentOwnerSigningAddress} is ${autoApprovedSignature}`);
        sanitizedUserActions.push({ signingAddress: currentOwnerSigningAddress, signature: autoApprovedSignature });
      }
      logger.info(`Signatures given to generate signindata to execute are :: ${JSON.stringify(userActions)}`);
      const { signingData: execTransactionSigningData } = await gnosisService.encodeExecTransactionCallData({
        networkId,
        safeAddress: accountAddress,
        transaction: { metadata },
        transactionUserActions: sanitizedUserActions,
        owner: currentOwnerSigningAddress,
      });
      for (const [singinStrategy, execTransactionSigningDataItem] of Object.entries(execTransactionSigningData)) {
        for (const [actionName, confirmationObj] of Object.entries(execTransactionSigningDataItem)) {
          if (actionName === confirmationStep) {
            signingData[singinStrategy][actionName] = {};
            signingData[singinStrategy][actionName] = confirmationObj;
          }
        }
      }
      return signingData;
    };

    const getTransactionDetails = async ({ transactionId, user }) => {
      const {
        walletAddress,
        organisation: { id: organisationId },
      } = user;
      let transactionInfo = await transactionRepository.findTransactionInfoByTransactionId(transactionId);
      if (!transactionInfo) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionInfo = transactionInfo.get({ plain: true });
      const {
        metadata,
        transaction_user_actions: userActions,
        account: { networkId, accountAddress },
        transaction_operations: transactionOperations,
      } = transactionInfo;
      let { signingData } = transactionInfo;
      transactionInfo = omit(['signingData'], transactionInfo);
      for (const transactionOperation of transactionOperations) {
        const { details, type } = transactionOperation;
        if (type === TRANSACTION.OPERATIONS.TRANSFER) {
          const {
            token: { address: tokenAddress },
            amount,
          } = details;
          // dont do in listing transaction page
          const tokenValueInUsd = await tokenPricesService.getPricesByNetworkIdTokenAddress({ tokenAddress, networkId });
          transactionOperation.tokenValueInUsd = tokenValueInUsd * amount;
        }
      }
      const tags = await entityTaggingService.getResourceTagByEntityIds([transactionId]);
      const safeOwnersResult = await gnosisService.getSafeOwners({ requests: [{ safeAddress: accountAddress, networkId }] });
      const { owners, threshold } = safeOwnersResult[accountAddress][networkId];
      logger.info(`Owner list :: ${JSON.stringify(owners)}`);
      if ([TRANSACTION.EXECUTION_STATUS.SUCCESSFUL, TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE].includes(transactionInfo.executionStatus)) {
        return { transactionInfo, ...{} };
      }
      const currentOwner = owners.filter((owner) => owner === walletAddress);
      const currentOwnerSigningAddress = currentOwner[0];
      const [otherApproveAction, otherRejectAction] = [[], []];
      for (const userAction of userActions) {
        if (userAction.action === TRANSACTION.USER_ACTION_STATUS.REJECT && userAction.user.walletAddress !== walletAddress) {
          otherRejectAction.push(userAction);
        }
        if (userAction.action === TRANSACTION.USER_ACTION_STATUS.REJECT && userAction.user.walletAddress === walletAddress) {
          delete signingData.defaultSigningStrategy.REJECT;
        }
        if (userAction.action === TRANSACTION.USER_ACTION_STATUS.APPROVE && userAction.user.walletAddress !== walletAddress) {
          otherApproveAction.push(userAction);
        }
        if (userAction.action === TRANSACTION.USER_ACTION_STATUS.APPROVE && userAction.user.walletAddress === walletAddress) {
          delete signingData.defaultSigningStrategy.APPROVE;
        }
      }
      // append approve execute object in signin data only once
      if (otherApproveAction.length + 1 >= threshold) {
        signingData = await _generateSigninData({
          userActions,
          currentOwnerSigningAddress,
          networkId,
          accountAddress,
          metadata,
          signingData,
          confirmationStep: TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE,
        });
      }
      // append reject execute object in signin data only once
      if (otherRejectAction.length + 1 >= threshold) {
        signingData = await _generateSigninData({
          userActions,
          currentOwnerSigningAddress,
          networkId,
          accountAddress,
          metadata,
          signingData,
          confirmationStep: TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE,
        });
      }
      // append pending users in user action object, dont do in listing
      const users = await userAccountOrgUtilService.getUsersByOrgIdAccountId({ accountId: transactionInfo.accountId, organisationId });
      for (const currentUser of users) {
        const currentUserAction = userActions.filter((userAction) => userAction.user.id === currentUser.id);
        if (currentUserAction.length === 0) {
          userActions.push({
            signature: null,
            action: TRANSACTION.USER_ACTION_STATUS.PENDING,
            user: { walletAddress: currentUser.walletAddress, name: currentUser.name, email: currentUser.email, id: currentUser.id },
          });
        }
      }
      tags && tags.length && (transactionInfo.tags = tags);
      await transactionRepository.update({ signingData }, transactionId);
      return { transactionInfo, signingData };
    };

    // used for gnosis, dont use this
    const getTransactions = async ({ accountId }) => {
      const transactionInfoList = await transactionRepository.findTransactionsByAccountId(accountId);
      if (!transactionInfoList) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${accountId}`);
      }
      return transactionInfoList;
    };

    const isTransactionExecutable = async ({ transactionId }) => {
      let transactionInfo = await transactionRepository.findTransactionInfoByTransactionId(transactionId);
      if (!transactionInfo) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionInfo = transactionInfo.get({ plain: true });
      const {
        account: { accountAddress, networkId, nonce: coinshiftNonce },
      } = transactionInfo;
      const blockChainNonce = await gnosisService.getTransactionNonce({ safeAddress: accountAddress, networkId });
      const isExecutable = blockChainNonce > coinshiftNonce;
      if (!isExecutable) {
        await transactionRepository.update({ executionStatus: TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE }, transactionId);
      }
      return { isExecutable };
    };

    const findAllTransactionsBy = async (filters) => {
      const sequelizeWhere = await utils.generateSequelizeWhereObj(filters, sequelizeSearch.transactionSearch);
      const transactionDetails = await transactionRepository.findAndCountAll(
        [
          'id',
          'accountId',
          'organisationId',
          'transactionHash',
          'transactionFee',
          'executionStatus',
          'notes',
          'executionPlatform',
          'origin',
          'metadata',
          'createdBy',
          'createdAt',
        ],
        sequelizeWhere
      );
      const transactionObj = transactionDetails.rows.map((transactionDetail) => [transactionDetail.id, transactionDetail.createdBy]);
      const accountIds = transactionDetails.rows.map((transactionDetail) => transactionDetail.accountId);
      const transactionInitiatorMap = new Map(transactionObj);
      const transactionUserActionsMap = await transactionUserService.getUserActionMapByTransactionIds(transactionInitiatorMap);
      const transactionOperationsMap = await transactionOperationService.getOperationsByTransactionIds(Array.from(transactionInitiatorMap.keys()));
      const accountMap = await accountService.getAccountMapByAccountIds(accountIds);
      const tagMap = await entityTaggingService.getResourceTagByEntityIds(Array.from(transactionObj.keys()));
      for (let transactionDetail of transactionDetails.rows) {
        transactionDetail = transactionDetail.get({ plain: true });
        transactionDetail.userActions = transactionUserActionsMap.get(transactionDetail.id);
        transactionDetail.operations = transactionOperationsMap.get(transactionDetail.id);
        transactionDetail.tags = tagMap.get(transactionDetail.id);
        transactionDetail.account = accountMap.get(transactionDetail.accountId);
        delete transactionDetail.createdBy;
        delete transactionDetail.accountId;
        delete transactionDetail.organisationId;
      }
      return transactionDetails;
    };

    return {
      createTransaction,
      getTransactionDetails,
      captureUserAction,
      getTransactions,
      getTransactionNonce,
      isTransactionExecutable,
      findAllTransactionsBy,
    };
  }
);
