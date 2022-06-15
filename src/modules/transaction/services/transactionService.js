const { define } = require('src/containerHelper');
const xss = require('xss');
const { Web3Adapter } = require('contract-proxy-kit');
const { omit } = require('ramda');
const { Op } = require('sequelize');

module.exports = define(
  'transactionService',
  ({
    accountService,
    config,
    userAccountOrgUtilService,
    tokenPricesService,
    entityTaggingService,
    transactionUserService,
    transactionOperationService,
    transactionRepository,
    userService,
    transactionDecorator: { transaction },
    gnosisService,
    CustomError,
    transactionUtilService,
    constants: { RUNTIME_ERROR, TRANSACTION, sequelizeSearch, events, TAG_TYPES, ZERO_ADDRESS, notifications, ACCOUNT },
    logger,
    web3,
    eventService,
    utils,
    networkTokenService,
    transactionHashLogService,
    nativeTokenUtilService,
    bigNumber,
    transactionNotesService,
    organisationAccountService,
  }) => {
    const isTransactionExecutable = async ({ transactionId }) => {
      let transactionInfo = await transactionRepository.findTransactionInfoByTransactionId(transactionId);
      if (!transactionInfo) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionInfo = transactionInfo.get({ plain: true });
      if (
        [
          TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
          TRANSACTION.EXECUTION_STATUS.SUBMITTED,
          TRANSACTION.EXECUTION_STATUS.PROPOSAL,
          TRANSACTION.EXECUTION_STATUS.DISCARD,
          TRANSACTION.EXECUTION_STATUS.FAILED,
          TRANSACTION.EXECUTION_STATUS.REJECTED,
        ].includes(transactionInfo.executionStatus)
      ) {
        return { isExecutable: true, doPastTransactionExist: false };
      }
      const {
        account: { accountAddress, networkId },
        metadata,
        organisationId,
      } = transactionInfo;
      const coinshiftNonce = metadata?.input?.APPROVE?.nonce ?? 0;
      const blockChainNonce = await gnosisService.getTransactionNonce({ safeAddress: accountAddress, networkId, organisationId });
      const isExecutable = blockChainNonce > coinshiftNonce;
      let doPastTransactionExist = false;
      const pastTransactionCount = await transactionRepository.findPastTransactionsByAccountId(
        transactionInfo.accountId,
        transactionInfo.createdAt,
        organisationId
      );
      if (isExecutable) {
        logger.info(`blockChainNonce :: ${blockChainNonce} and coinshiftNonce :: ${coinshiftNonce} for transactionId :: ${transactionId}`);
        await transactionRepository.update({ executionStatus: TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE }, transactionId);
      }
      pastTransactionCount > 0 && (doPastTransactionExist = true);
      return { isExecutable: !isExecutable, doPastTransactionExist };
    };

    const _manageOwnersValidation = ({ owners, transactionType, operations }) => {
      switch (transactionType) {
        case TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER: {
          const removedOwner = operations.map((operation) => operation.owner);
          const existence = owners.some((owner) => removedOwner.includes(owner));
          return { ownerValidation: !existence, message: 'EOA address must be part of safe' };
        }
        case TRANSACTION.TRANSACTION_TYPES.ADD_OWNER: {
          const addedOwners = operations.map((operation) => operation.owner);
          const existence = owners.some((owner) => addedOwners.includes(owner));
          return { ownerValidation: existence, message: 'This EOA address is already part of safe' };
        }
        case TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER: {
          const replaceOwners = operations.map((operation) => operation.newOwner);
          const existence = owners.some((owner) => replaceOwners.includes(owner));
          return { ownerValidation: existence, message: 'This EOA address is already part of safe' };
        }
        default:
          throw new Error('Implementation not found');
      }
    };

    const createTransaction = async (data) => {
      const {
        body: { accountId, origin, operations: operationsInput, notes = '', feMetaData, transactionType, isProposal, tagIds },
        user: {
          id: loggedInUserId,
          organisation: { id: organisationId },
        },
      } = data;
      let executionStatus = TRANSACTION.EXECUTION_STATUS.CREATED;

      if (isProposal) {
        executionStatus = TRANSACTION.EXECUTION_STATUS.PROPOSAL;
      }

      const accountDetails = await accountService.findAccountByAccountId(accountId);
      if (!accountDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Account not exist');
      }
      const { networkId, accountAddress } = accountDetails;

      const user = await userService.findUserByUserId(loggedInUserId);
      const safeOwnersResult = await gnosisService.getSafeOwners({ requests: [{ safeAddress: accountAddress, networkId }] });
      const { owners } = safeOwnersResult[accountAddress][networkId];
      const isSigner = owners.includes(user.walletAddress);
      if (
        [TRANSACTION.TRANSACTION_TYPES.ADD_OWNER, TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER, TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER].includes(
          transactionType
        )
      ) {
        const { ownerValidation, message } = _manageOwnersValidation({ owners, transactionType, operations: operationsInput });
        if (ownerValidation) {
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, message);
        }
      }
      if (!isSigner && executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `You have no rights to create transaction`);
      }

      const operations = await transactionUtilService.decorateOperations({ networkId, operations: operationsInput });
      logger.info(`Getting signature metadata for account: ${accountId} in networkId ${networkId}`);
      let [signingData, nonce] = ['', undefined];
      let metadata = '';
      const transactionPayload = {
        accountId,
        organisationId,
        origin,
        executionPlatform: TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
        direction: TRANSACTION.DIRECTION.OUTGOING,
        executionStatus,
        metadata,
        signingData,
        feMetaData,
        transactionType,
      };
      if (executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED) {
        const encodeTransactionActionsSignatureDataResponse = await gnosisService.encodeTransactionActionsSignatureData({
          operations,
          networkId,
          safeAddress: accountDetails.accountAddress,
          accountId,
          organisationId,
        });
        transactionPayload.metadata = encodeTransactionActionsSignatureDataResponse?.metadata;
        metadata = encodeTransactionActionsSignatureDataResponse?.metadata;
        nonce = metadata?.input?.APPROVE?.nonce;
        transactionPayload.signingData = encodeTransactionActionsSignatureDataResponse?.signingData;
        signingData = transactionPayload.signingData;
      } else {
        delete transactionPayload.metadata;
        delete transactionPayload.signingData;
      }
      let autoApprovedSignature;
      if (owners.length === 1 && !isProposal) {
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
      if (executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED) {
        transactionPayload.createdBy = loggedInUserId;
        transactionPayload.createdAt = Date.now();
      }
      if (executionStatus === TRANSACTION.EXECUTION_STATUS.PROPOSAL) {
        transactionPayload.proposedBy = loggedInUserId;
        transactionPayload.proposedAt = Date.now();
      }
      let totalFiatBalance = 0;
      for (const operation of operations) {
        if ([TRANSACTION.OPERATIONS.ERC20_OUTGOING].includes(operation.type)) {
          // store icon, symbol
          let tokenInfo;
          if (operation?.token?.address === ZERO_ADDRESS) {
            tokenInfo = nativeTokenUtilService.getNativeTokenInfo(operation.networkId);
          } else {
            tokenInfo = await networkTokenService.setOrGetCacheByNetworkIdTokenAddress(operation.networkId, operation.token.address);
          }

          operation.token.symbol = tokenInfo.symbol;
          operation.token.logoUrl = tokenInfo.logoUrl;
          // store token amount and fiatBalance
          const fiatConversionRate = await tokenPricesService.getPricesByNetworkIdTokenAddress({ networkId, tokenAddress: operation.token.address });
          const fiatBalance = bigNumber.wrap(fiatConversionRate * operation.amount).toFixed(5);
          operation.fiatConversion = fiatConversionRate;
          operation.fiatBalance = fiatBalance;
          totalFiatBalance = bigNumber.add(totalFiatBalance, fiatBalance).toFixed(5);
        }
      }
      let transactionId = '';
      await transaction(async () => {
        const transactionInstance = await transactionRepository.create({ ...transactionPayload });
        transactionId = transactionInstance?.id;
        if (transactionId && tagIds && tagIds.length) {
          await entityTaggingService.addResourceTaggingByIds(transactionId, TAG_TYPES.TRANSACTION, tagIds, organisationId);
        }
        await transactionOperationService.createTransactionOperations({ transactionId, operations });
        if (notes) {
          await transactionNotesService.createOrUpdate({ notes: xss(notes), transactionId, organisationId });
        }
        executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED && (await accountService.captureNonce({ accountId, nonce }));
      })();
      // notification only for transfer operation
      if (TRANSACTION.TRANSACTION_TYPES.MASS_PAYOUT === transactionType) {
        const eventName = !isProposal ? events.NOTIFICATION.TRANSACTION.CREATE_TRANSACTION : events.NOTIFICATION.TRANSACTION.CREATE_PROPOSAL;
        await eventService.publishAppEvent(eventName, {
          account: accountDetails,
          user: { id: loggedInUserId },
          organisation: { id: organisationId },
          transaction: { fiatBalance: bigNumber.wrap(totalFiatBalance).toFixed(5), id: transactionId },
          notificationType: notifications.NOTIFICATION_TYPES.PUSH,
        });
      }
      if (
        [
          TRANSACTION.TRANSACTION_TYPES.ADD_OWNER,
          TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER,
          TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER,
          TRANSACTION.TRANSACTION_TYPES.CHANGE_THRESHOLD,
        ].includes(transactionType)
      ) {
        await eventService.publishAppEvent(transactionType, {
          account: accountDetails,
          user: { id: loggedInUserId },
          organisation: { id: organisationId },
          transaction: { fiatBalance: bigNumber.wrap(totalFiatBalance).toFixed(5), id: transactionId },
          notificationType: notifications.NOTIFICATION_TYPES.PUSH,
        });
      }

      return { accountId, transactionId, signingData };
    };

    const captureUserAction = async ({ transactionId, body, loggedInUser }) => {
      const { action, transactionHash } = body;
      let { signature } = body;
      const { signingType } = body;
      const originalSignature = signature;
      let startBlockNumber;
      const {
        id: loggedInUserId,
        walletAddress,
        organisation: { id: organisationId },
      } = loggedInUser;
      // validations
      let transactionDetails = await transactionRepository.findBy(
        [
          'id',
          'organisationId',
          'accountId',
          'executionStatus',
          'signingData',
          'metadata',
          'initiatedAt',
          'initiatedBy',
          'executedAt',
          'executedBy',
          'createdAt',
          'transactionType',
        ],
        {
          id: transactionId,
        }
      );
      if (!transactionDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      if (transactionDetails.organisationId !== organisationId) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `You have no rights to do any confirmation`);
      }
      if (action === TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE || action === TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE) {
        const executedUserAction = await transactionUserService.getExecutedActionByTransactionIdAction(transactionDetails.id, action);
        if (executedUserAction.length > 0) {
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction Execution has already been started`);
        }
      }
      transactionDetails = transactionDetails.get({ plain: true });
      // const transferOperation = await transactionOperationService.findTransferOperationsByTransactionId({
      //   transactionId: transactionDetails.id,
      //   type: TRANSACTION.OPERATIONS.ERC20_OUTGOING,
      // });
      if (transactionDetails.executionStatus === TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE) {
        throw new CustomError(
          RUNTIME_ERROR.code,
          RUNTIME_ERROR.status,
          `Transaction has been marked as ${TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE}`
        );
      }
      // user should be signer
      let userAccountOrg = await userAccountOrgUtilService.getUserAccountOrgByUserIdAccountIdOrgId(
        loggedInUserId,
        transactionDetails.accountId,
        organisationId
      );
      if (!userAccountOrg) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You are not signer');
      }
      userAccountOrg = userAccountOrg.get({ plain: true });

      const isSigner = await gnosisService.isSigner(
        userAccountOrg.account.accountAddress,
        userAccountOrg.account.networkId,
        userAccountOrg.user_organisation.user.walletAddress
      );
      if (!isSigner) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You are not signer');
      }
      // account existence
      const accountDetails = await accountService.findAccountByAccountId(transactionDetails.accountId);
      if (!accountDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Account not exist');
      }
      const transactionObject = {};
      if (
        !transactionDetails.initiatedBy &&
        !transactionDetails.initiatedAt &&
        [TRANSACTION.USER_ACTION_STATUS.APPROVE, TRANSACTION.USER_ACTION_STATUS.REJECT].includes(action)
      ) {
        transactionObject.initiatedBy = loggedInUserId;
        transactionObject.initiatedAt = Date.now();
      }

      if (
        !transactionDetails.executedBy &&
        !transactionDetails.executedAt &&
        [TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE, TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE].includes(action)
      ) {
        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[accountDetails.networkId].networkRpcUrl);
        startBlockNumber = (await web3RpcInstance.eth.getBlockNumber()) - 10; // for safety, please decrease block number if not mined
        transactionObject.submittedAt = Date.now();
        transactionObject.metadata = transactionDetails.metadata;
        transactionObject.metadata.startBlockNumber = startBlockNumber;
        transactionObject.transactionHash = transactionHash;
      }
      // signature verification
      const { signingData } = transactionDetails;
      if ([TRANSACTION.USER_ACTION_STATUS.APPROVE, TRANSACTION.USER_ACTION_STATUS.REJECT].includes(action)) {
        signature = await transactionUtilService.transactionSignatureVerification({
          signature,
          originalSignature,
          signingData,
          walletAddress,
          action,
          signingType,
        });
        if (transactionDetails.executionStatus === TRANSACTION.EXECUTION_STATUS.PROPOSAL) {
          transactionObject.createdBy = loggedInUserId;
          transactionObject.createdAt = Date.now();
          transactionObject.executionStatus = TRANSACTION.EXECUTION_STATUS.CREATED;
        }
      }

      const { accountAddress, networkId } = accountDetails;
      // fetch owners from blockchain
      const safeOwnersResult = await gnosisService.getSafeOwners({ requests: [{ safeAddress: accountAddress, networkId }] });
      const { owners } = safeOwnersResult[accountAddress][networkId];
      const currentOwner = owners.filter((owner) => owner === walletAddress);
      if (currentOwner.length === 0) {
        logger.info(`You are not signer or not part of the account`);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You are not signer or not part of the account');
      }
      const currentUserAction = await transactionUserService.getUserActionByUserIdTransactionIdAction(loggedInUserId, transactionDetails.id, action);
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
        await transactionUserService.updateTransactionUser({ action, signature }, loggedInUserId, transactionId, action);
      }
      if (action === TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE || action === TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE) {
        // capture transaction hash in log table
        await transaction(async () => {
          await transactionHashLogService.createTransactionHashLog({ transactionHash, transactionId });
          await transactionRepository.update({ ...transactionObject, executionStatus: TRANSACTION.EXECUTION_STATUS.SUBMITTED }, transactionId);
        })();
        // capture transaction hash and mark status as complete
        await eventService.publishAppEvent(events.CAPTURE_TRANSACTION_HASH, {
          transactionId,
          transactionHash,
          networkId,
          walletAddress,
          startBlockNumber,
          loggedInUser,
          action,
        });
      } else if (Object.keys(transactionObject).length) {
        await transactionRepository.update(transactionObject, transactionId);
      }
      if (
        [
          TRANSACTION.TRANSACTION_TYPES.ADD_OWNER,
          TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER,
          TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER,
          TRANSACTION.TRANSACTION_TYPES.CHANGE_THRESHOLD,
          TRANSACTION.TRANSACTION_TYPES.MASS_PAYOUT,
        ].includes(transactionDetails.transactionType)
      ) {
        const eventName = action;
        // notification transaction approval or reject
        await eventService.publishAppEvent(eventName, {
          account: { id: transactionDetails.accountId, networkId, name: accountDetails.name, accountAddress: accountDetails.accountAddress },
          user: loggedInUser,
          organisation: { id: organisationId },
          transaction: { id: transactionId, transactionType: transactionDetails.transactionType },
          notificationType: notifications.NOTIFICATION_TYPES.PUSH,
        });
      }
    };

    const _generateSigninData = async (data) => {
      const { action, userActions, currentOwnerSigningAddress, networkId, accountAddress, metadata, signingData, confirmationStep, operations } =
        data;
      let isSignatureAlreadyTaken = false;
      const sanitizedUserActions = [];
      const userActionMap = new Map();
      for (const userAction of userActions) {
        if (currentOwnerSigningAddress === userAction.user.walletAddress && userAction.action === action && userAction.signature !== null) {
          isSignatureAlreadyTaken = true;
        }
        if (!!userAction.signature && userAction.action === action) {
          if (!userActionMap.has(`${userAction.user.walletAddress}`)) {
            sanitizedUserActions.push({ signingAddress: userAction.user.walletAddress, signature: userAction.signature });
          } else {
            userActionMap.set(`${userAction.user.walletAddress}`, true);
          }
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
      logger.info(`Signatures given to generate signindata to execute are :: ${JSON.stringify(sanitizedUserActions)} for action ${action}`);
      const { signingData: execTransactionSigningData } = await gnosisService.encodeExecTransactionCallData({
        operations,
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

    // TODO: don't show signatures from other users
    // TODO: always get the signers and threshold from blockchain directly
    // TODO: filter out user actions while creating auto approval signatures in case the users change
    const getTransactionDetails = async ({ transactionId, user }) => {
      const {
        walletAddress,
        id: loggedInUserId,
        organisation: { id: organisationId },
      } = user;
      let transactionInfo = await transactionRepository.findTransactionInfoByTransactionId(transactionId);
      if (!transactionInfo) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionInfo = transactionInfo.get({ plain: true });
      const {
        metadata,
        executionStatus,
        accountId,
        transaction_operations: operations,
        account: { networkId, accountAddress },
      } = transactionInfo;

      if (transactionInfo) {
        const safeThresholdsResponse = await gnosisService.getSafeThresholds({ requests: [{ safeAddress: accountAddress, networkId }] });
        transactionInfo.account.threshold = safeThresholdsResponse[accountAddress][networkId];
      }
      const safeOwnersResult = await gnosisService.getSafeOwners({ requests: [{ safeAddress: accountAddress, networkId }] });
      const { owners, threshold } = safeOwnersResult[accountAddress][networkId];
      transactionInfo.transaction_user_actions = transactionInfo.transaction_user_actions.filter((e) => owners.includes(e.user.walletAddress));
      logger.info(`Owner list :: ${JSON.stringify(owners)}`);
      const userActions = transactionInfo.transaction_user_actions;

      let { signingData } = transactionInfo;
      transactionInfo = omit(['signingData'], transactionInfo);
      const transactionFiatBalanceMap = new Map();
      const tags = await entityTaggingService.getResourceTagByEntityIdsOrganisationId({ ids: [transactionId], organisationId });
      transactionInfo.tags = tags.size > 0 ? Array.from(...tags.values()) : [];
      transactionInfo.totalFiatBalance = transactionFiatBalanceMap.get(transactionInfo.id);
      transactionInfo.ownersCount = owners.length;
      const organisationAccount = await organisationAccountService.findOrganizationAccount(['id', 'accountName'], {
        accountId,
        organisationId,
        isActive: true,
      });
      transactionInfo.account.accountName = organisationAccount?.accountName ?? ACCOUNT.NAME;
      if (transactionInfo?.metadata?.input?.APPROVE) {
        transactionInfo.nonce = transactionInfo?.metadata?.input?.APPROVE.nonce;
      }
      if (transactionInfo.organisationId !== organisationId) {
        delete transactionInfo.metadata;
        delete transactionInfo.signingData;
        // delete transactionInfo.notes;
      }
      const transactionNote = await transactionNotesService.getTransactionByTransactionIdOrgId({ transactionId, organisationId });
      if (transactionNote) {
        transactionInfo.notes = transactionNote?.[0]?.notes;
      }
      transactionInfo.createdBy = transactionInfo.createdBy ? await userService.findUserByUserId(transactionInfo.createdBy) : {};
      transactionInfo.initiatedBy = transactionInfo.initiatedBy ? await userService.findUserByUserId(transactionInfo.initiatedBy) : {};
      transactionInfo.proposedBy = transactionInfo.proposedBy ? await userService.findUserByUserId(transactionInfo.proposedBy) : {};
      transactionInfo.executedBy = transactionInfo.executedBy ? await userService.findUserByUserId(transactionInfo.executedBy) : {};
      let users = await userService.findUsersAndOrgDetailsByWalletAddresses(owners, organisationId);
      const existingUsersWalletAddresses = users.map((e) => e.walletAddress);
      const existingUsersWalletAddressesSet = new Set(existingUsersWalletAddresses);
      const ownersUsersWalletAddressesSet = new Set(owners);
      const newUsersWalletAddresses = owners.filter((e) => !existingUsersWalletAddressesSet.has(e));
      const removedUserWalletAddresses = existingUsersWalletAddresses.filter((e) => !ownersUsersWalletAddressesSet.has(e));
      if (newUsersWalletAddresses.length > 0 || removedUserWalletAddresses.length > 0) {
        const accountList = [
          {
            accountAddress: web3.toCheckSum(accountAddress),
            owners: owners.map((owner) => ({ walletAddress: owner })),
            isImported: true,
            threshold,
            networkId: parseInt(networkId, 10),
            source: TRANSACTION.ORIGIN.SOURCE,
          },
        ];
        await eventService.publishAppEvent(events.BULK_ACCOUNT_IMPORT, {
          body: { accounts: accountList },
          userId: loggedInUserId,
          walletAddress,
          organisationId,
          safeAddressesNetworkIds: [`${web3.toCheckSum(accountAddress)}_${parseInt(networkId, 10)}`],
          internalCall: true,
        });
      }

      users = await userService.findUsersAndOrgDetailsByWalletAddresses(owners, organisationId);
      const transactionOrigin = transactionInfo.origin;

      for (const userAction of userActions) {
        const currentUser = users.find((signedUser) => signedUser.id === userAction.user.id);
        if (!!currentUser) {
          userAction.user.name =
            transactionInfo.organisationId === organisationId && currentUser?.user_organisations?.[0]?.status === 'CREATED' ? currentUser.name : '';
          userAction.user.email =
            transactionInfo.organisationId === organisationId && currentUser?.user_organisations?.[0]?.status === 'CREATED' ? currentUser.name : '';
        }
      }
      users = users && users.length ? users : [];
      newUsersWalletAddresses.forEach((newUserwalletAddress) => {
        users.push({
          walletAddress: newUserwalletAddress,
        });
      });

      users = users && users.length ? users : [];
      newUsersWalletAddresses.forEach((newUserwalletAddress) => {
        users.push({
          walletAddress: newUserwalletAddress,
        });
      });

      // append pending users in user action object, dont do in listing
      if (transactionOrigin === TRANSACTION.ORIGIN.COINSHIFT_CORE) {
        for (const currentUser of users) {
          const currentUserAction = userActions.filter((userAction) => userAction.user.id === currentUser.id);
          if (currentUserAction.length === 0) {
            userActions.push({
              signature: null,
              action:
                executionStatus === TRANSACTION.EXECUTION_STATUS.PROPOSAL
                  ? TRANSACTION.USER_ACTION_STATUS.PROPOSAL_PENDING
                  : TRANSACTION.USER_ACTION_STATUS.PENDING,
              user: {
                walletAddress: currentUser.walletAddress,
                name:
                  transactionInfo.organisationId === organisationId && currentUser?.user_organisations?.[0]?.status === 'CREATED'
                    ? currentUser.name
                    : '',
                email:
                  transactionInfo.organisationId === organisationId && currentUser?.user_organisations?.[0]?.status === 'CREATED'
                    ? currentUser.email
                    : '',
                id: currentUser.id,
                userStatus: currentUser?.user_organisations?.[0]?.status ?? 'PENDING',
              },
            });
          }
        }
      }
      let totalFiatBalance = 0;
      for (const operation of operations) {
        totalFiatBalance = bigNumber.add(totalFiatBalance, operation.details.fiatBalance).toFixed(5);
        if (transactionInfo.organisationId !== organisationId) {
          delete operation.details.name;
        }
      }
      transactionInfo.totalFiatBalance = totalFiatBalance;
      // fetch contact names from contact
      if (
        [
          TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
          TRANSACTION.EXECUTION_STATUS.SUBMITTED,
          TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
          TRANSACTION.EXECUTION_STATUS.DISCARD,
          TRANSACTION.EXECUTION_STATUS.REJECTED,
        ].includes(transactionInfo.executionStatus)
      ) {
        if (transactionInfo.organisationId !== organisationId) {
          delete transactionInfo.feMetaData;
        }

        transactionInfo.transaction_operations = transactionInfo.transaction_operations.map((operation) => {
          if (transactionInfo.organisationId !== organisationId) {
            if (operation.details && operation.details.metaInfo) {
              operation.details.metaInfo.name = '';
              operation.details.metaInfo.ens = '';
              operation.details.metaInfo.tags = [];
            }

            if (operation.metaInfo) {
              operation.metaInfo.name = '';
              operation.metaInfo.ens = '';
              operation.metaInfo.tags = [];
            }
          }
          return operation;
        });

        return { transactionInfo, ...{} };
      }
      // add current user wallet address to eip712 structured data
      if (signingData) {
        for (const [singinStrategy, execTransactionSigningDataItem] of Object.entries(signingData)) {
          if (singinStrategy === 'eip712SigningStrategy') {
            for (const [actionName, confirmationObj] of Object.entries(execTransactionSigningDataItem)) {
              signingData[singinStrategy][actionName] = [walletAddress, confirmationObj];
            }
          }
        }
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
          delete signingData.eip712SigningStrategy.REJECT;
        }
        if (userAction.action === TRANSACTION.USER_ACTION_STATUS.APPROVE && userAction.user.walletAddress !== walletAddress) {
          otherApproveAction.push(userAction);
        }
        if (userAction.action === TRANSACTION.USER_ACTION_STATUS.APPROVE && userAction.user.walletAddress === walletAddress) {
          delete signingData.defaultSigningStrategy.APPROVE;
          delete signingData.eip712SigningStrategy.APPROVE;
        }
      }
      // get past transactions
      const pastTransactionCount = await transactionRepository.findPastTransactionsByAccountId(
        transactionInfo.accountId,
        transactionInfo.createdAt,
        organisationId
      );
      // append approve execute object in signin data only once
      if (
        transactionInfo.executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED &&
        pastTransactionCount === 0 &&
        otherApproveAction.length + 1 >= threshold &&
        currentOwnerSigningAddress
      ) {
        signingData = await _generateSigninData({
          userActions,
          operations,
          currentOwnerSigningAddress,
          networkId,
          accountAddress,
          metadata,
          signingData,
          action: TRANSACTION.USER_ACTION_STATUS.APPROVE,
          confirmationStep: TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE,
        });
      }
      // append reject execute object in signin data only once
      if (
        transactionInfo.executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED &&
        pastTransactionCount === 0 &&
        otherRejectAction.length + 1 >= threshold &&
        currentOwnerSigningAddress
      ) {
        signingData = await _generateSigninData({
          userActions,
          operations,
          currentOwnerSigningAddress,
          networkId,
          accountAddress,
          metadata,
          signingData,
          action: TRANSACTION.USER_ACTION_STATUS.REJECT,
          confirmationStep: TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE,
        });
      }

      if (transactionInfo.organisationId !== organisationId) {
        delete transactionInfo.feMetaData;
      }

      transactionInfo.transaction_operations = transactionInfo.transaction_operations.map((operation) => {
        if (transactionInfo.organisationId !== organisationId) {
          if (operation.details && operation.details.metaInfo) {
            operation.details.metaInfo.name = '';
            operation.details.metaInfo.ens = '';
            operation.details.metaInfo.tags = [];
          }

          if (operation.metaInfo) {
            operation.metaInfo.name = '';
            operation.metaInfo.ens = '';
            operation.metaInfo.tags = [];
          }
        }
        return operation;
      });

      const loggedInUser = await userService.findUserByUserId(loggedInUserId);

      if (owners.includes(loggedInUser.walletAddress)) {
        return { transactionInfo, signingData };
      }
      return { transactionInfo };
    };

    // used for gnosis, dont use this
    const getTransactions = async ({ accountId }) => {
      const transactionInfoList = await transactionRepository.findTransactionsByAccountId(accountId);
      if (!transactionInfoList) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${accountId}`);
      }
      return transactionInfoList;
    };

    const findAllTransactionsBy = async (filters) => {
      const { organisationId } = filters;
      let [isHistory, isRecentTransaction] = [false, false];
      let orderBy = 'createdAt';
      const statusEnum = {
        QUEUED: [TRANSACTION.EXECUTION_STATUS.CREATED, TRANSACTION.EXECUTION_STATUS.SUBMITTED],
        HISTORY: [
          TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
          TRANSACTION.EXECUTION_STATUS.FAILED,
          TRANSACTION.EXECUTION_STATUS.REJECTED,
          // TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
        ],
        PROPOSAL: [TRANSACTION.EXECUTION_STATUS.PROPOSAL],
        DISCARD: [TRANSACTION.EXECUTION_STATUS.DISCARD],
      };
      const orderByEnum = {
        QUEUED: 'createdAt',
        HISTORY: 'createdAt',
        PROPOSAL: 'proposedAt',
        DISCARD: 'proposedAt',
      };
      if (filters.status && Object.keys(statusEnum).includes(filters.status)) {
        const statuses = statusEnum[filters.status.toUpperCase()];
        orderBy = orderByEnum[filters.status.toUpperCase()] ?? 'createdAt';
        if (filters.status === 'HISTORY') {
          isHistory = true;
          delete filters.organisationId;
        }
        filters.status = statuses;
      } else {
        isRecentTransaction = true;
      }
      if (filters.accountAddresses) {
        const accounts = await accountService.findAccountByAccountAddressesNetworkId(filters.accountAddresses);
        filters.accountId = accounts.map((account) => account.id);
      }
      let sequelizeWhere = await utils.generateSequelizeWhereObj(filters, sequelizeSearch.transactionSearch);
      if (isHistory) {
        sequelizeWhere = {
          [Op.or]: [
            sequelizeWhere,
            {
              execution_status: TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
              accountId: filters.accountId,
              organisationId,
            },
          ],
        };
      } else if (isRecentTransaction) {
        sequelizeWhere = {
          [Op.or]: [
            {
              execution_status: [TRANSACTION.EXECUTION_STATUS.SUCCESSFUL, TRANSACTION.EXECUTION_STATUS.REJECTED, TRANSACTION.EXECUTION_STATUS.FAILED],
              accountId: filters.accountId,
            },
            {
              execution_status: [
                TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
                TRANSACTION.EXECUTION_STATUS.CREATED,
                TRANSACTION.EXECUTION_STATUS.SUBMITTED,
              ],
              organisationId,
              accountId: filters.accountId,
            },
          ],
        };
      }
      const transactionDetails = await transactionRepository.findAndCountAll(
        [
          'id',
          'organisationId',
          'accountId',
          'transactionHash',
          'transactionType',
          'transactionFee',
          'executionStatus',
          'initiatedAt',
          'initiatedBy',
          'executedAt',
          'executedBy',
          'proposedAt',
          'proposedBy',
          'direction',
          'executionPlatform',
          'origin',
          'createdBy',
          'createdAt',
        ],
        sequelizeWhere,
        orderBy
      );
      const [transactionInitiatorMap, accountIds, transactionFiatBalanceMap] = [new Map(), [], new Map()];
      const [createdByIds, initiatedByIds, proposedByIds, executedByIds] = [[], [], [], []];
      let userActionCountObj = {};
      const transactionObj = new Map(transactionDetails.rows.map((transactionDetail) => [transactionDetail.id, transactionDetail.createdBy]));
      const transactionIds = [];
      for (const transactionDetail of transactionDetails.rows) {
        transactionInitiatorMap.set(transactionDetail.id, transactionDetail.createdBy);
        accountIds.push(transactionDetail.accountId);
        transactionIds.push(transactionDetail.id);
        transactionDetail.createdBy && createdByIds.push(transactionDetail.createdBy);
        transactionDetail.initiatedBy && initiatedByIds.push(transactionDetail.initiatedBy);
        transactionDetail.proposedBy && proposedByIds.push(transactionDetail.proposedBy);
        transactionDetail.executedBy && executedByIds.push(transactionDetail.executedBy);
        userActionCountObj[transactionDetail.id] = { approvedCount: 0, rejectedCount: 0 };
        transactionFiatBalanceMap.set(transactionDetail.id, 0);
      }
      const transactionNotesMap = new Map();
      const transactionNotes = await transactionNotesService.getTransactionByTransactionIdOrgId({ transactionId: transactionIds, organisationId });
      for (const transactionNote of transactionNotes) {
        transactionNotesMap.set(transactionNote.transactionId, transactionNote.notes);
      }
      userActionCountObj = await transactionUserService.getUserActionCountByTransactionIds(userActionCountObj);
      const transactionOperationsMap = await transactionOperationService.getOperationsByTransactionIds(
        Array.from(transactionInitiatorMap.keys()),
        transactionFiatBalanceMap
      );
      const uniqueAccountIds = Array.from(new Set(accountIds));
      const accountMap = await organisationAccountService.getAccountMapByAccountIds(uniqueAccountIds, organisationId);
      const tagMap = await entityTaggingService.getResourceTagByEntityIdsOrganisationId({ ids: Array.from(transactionObj.keys()), organisationId });
      const userMap = await userService.getUserMapByUserIds([...createdByIds, ...initiatedByIds, ...proposedByIds, ...executedByIds]);
      for (let transactionDetail of transactionDetails.rows) {
        transactionDetail = transactionDetail.get({ plain: true });
        transactionDetail.actionsCount = userActionCountObj[transactionDetail.id];
        transactionDetail.operations = transactionOperationsMap.get(transactionDetail.id);
        transactionDetail.totalFiatBalance = transactionFiatBalanceMap.get(transactionDetail.id);
        transactionDetail.tags = tagMap.get(transactionDetail.id) ?? [];
        transactionDetail.account = accountMap.get(transactionDetail.accountId) ?? {};
        transactionDetail.createdBy = userMap.get(transactionDetail.createdBy) ?? {};
        transactionDetail.initiatedBy = userMap.get(transactionDetail.initiatedBy) ?? {};
        transactionDetail.proposedBy = userMap.get(transactionDetail.proposedBy) ?? {};
        transactionDetail.executedBy = userMap.get(transactionDetail.executedBy) ?? {};
        transactionDetail.notes = transactionNotesMap.get(transactionDetail.id) ?? '';

        delete transactionDetail.accountId;
        delete transactionDetail.organisationId;
      }
      return transactionDetails;
    };

    const updateTransaction = async (data) => {
      const {
        body: { notes = '', tagIds },
        transactionId,
        loggedInUser: {
          organisation: { id: organisationId },
        },
      } = data;
      let transactionDetails = await transactionRepository.findBy(['id', 'organisationId', 'executionStatus'], {
        id: transactionId,
      });
      if (!transactionDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionDetails = transactionDetails.get({ plain: true });
      if (transactionDetails && transactionId && tagIds) {
        await entityTaggingService.addResourceTaggingByIds(transactionId, TAG_TYPES.TRANSACTION, tagIds, organisationId);
      }
      await transactionNotesService.createOrUpdate({ notes: xss(notes), transactionId, organisationId });
    };

    const updateTransactionMetadata = (metadata, transactionId) => transactionRepository.update(metadata, transactionId);

    const getSubmittedTransactions = () => transactionRepository.getSubmittedTransaction();

    const findTransactionById = (transactionId) => transactionRepository.findBy({ id: transactionId });

    return {
      createTransaction,
      getTransactionDetails,
      captureUserAction,
      getTransactions,
      isTransactionExecutable,
      findAllTransactionsBy,
      updateTransaction,
      getSubmittedTransactions,
      updateTransactionMetadata,
      findTransactionById,
    };
  }
);
