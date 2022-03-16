const { define } = require('src/containerHelper');
const xss = require('xss');

module.exports = define(
  'transactionService',
  ({
    accountService,
    config,
    utils,
    transactionUserService,
    transactionOperationService,
    transactionRepository,
    transactionDecorator: { transaction },
    gnosisService,
    CustomError,
    entityTaggingService,
    constants: { RUNTIME_ERROR, TRANSACTION, events, networkTypes },
    logger,
    transactionEntityActionLogService,
    eventService,
    networkTokenService,
    web3Listener,
    web3,
  }) => {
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

      return operations.map(({ type, to, amount, tokenAddress }) => ({
        type,
        to,
        amount,
        token: { address: tokenAddress, decimal: supportedTokens[tokenAddress].decimal },
      }));
    };

    const decorateOperations = async ({ networkId, operations }) => {
      operations = Array.isArray(operations) ? operations : [operations];

      const transferOperations = await decorateTransferOperations({
        networkId,
        operations: operations.filter(({ type }) => type === TRANSACTION.OPERATIONS.TRANSFER),
      });
      // TODO: add decorators for all supported operations here

      const result = [...transferOperations];

      if (result.length < operations.length) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `unsupported operations are added to the transaction`);
      }

      return result;
    };

    const createTransaction = async (data) => {
      const {
        body: { accountId, origin, operations: operationsInput, notes = '' },
        user: { id: loggedInUserId, walletAddress },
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
      });

      const { metadata } = encodeTransactionActionsSignatureDataResponse;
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
      })();
      return { transactionId, signingData };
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
      const currentOwner = owners.filter((owner) => owner === loggedInUser.walletAddress);
      if (currentOwner.length === 0) {
        logger.info(`You are not signer or not part of the account`);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You are not signer or not part of the account');
      }

      // store transaction user action
      const transactionUserAction = {
        transactionId: transactionDetails.id,
        userId: loggedInUserId,
        signingAddress: walletAddress,
        action,
        signature,
      };
      await transactionUserService.createTransactionUser(transactionUserAction);
      if (action === TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE || action === TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE) {
        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        try {
          const response = await web3Listener.getTransactionReceiptMined({ transactionHash, web3RpcInstance, timeout: 20000 });
          logger.info(`Transfer event for accountId :: ${transactionDetails.accountId} is ${JSON.stringify(response)}`);
          const updateTransactionData = { executionStatus: TRANSACTION.EXECUTION_STATUS.SUBMITTED, transactionHash };
          await transactionRepository.update(updateTransactionData, transactionId);
        } catch (error) {
          const updateTransactionData = { executionStatus: TRANSACTION.EXECUTION_STATUS.FAILED, transactionHash };
          await transactionRepository.update(updateTransactionData, transactionId);
        }
        // TODO: call the web3.getTransactionReceiptMined function and update the executionStatus :: Vikram
      }
    };

    const _generateSigninData = async ({
      userActions,
      currentOwnerSigningAddress,
      networkId,
      accountAddress,
      metadata,
      signingData,
      confirmationStep,
    }) => {
      let isSignatureAlreadyTaken = false;
      const sanitizedUserActions = [];
      for (const userAction of userActions) {
        if (currentOwnerSigningAddress === userAction.user.walletAddress) {
          isSignatureAlreadyTaken = true;
        }
        sanitizedUserActions.push({ signingAddress: userAction.user.walletAddress, signature: userAction.signature });
      }
      if (isSignatureAlreadyTaken) {
        // verify this logic with Sri
        const autoApprovedSignature = `${web3.web3.eth.abi.encodeParameters(['address', 'uint256'], [currentOwnerSigningAddress, 0])}01`;
        sanitizedUserActions.push({ signingAddress: currentOwnerSigningAddress, signature: autoApprovedSignature });
      }
      const { signingData: execTransactionSigningData } = await gnosisService.encodeExecTransactionCallData({
        networkId,
        safeAddress: accountAddress,
        transaction: { metadata },
        transactionUserActions: sanitizedUserActions,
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

    const transactionConfirmationEligibility = ({
      currentConfirmationStep,
      approvalCount,
      rejectionCount,
      threshold,
      loggedInUserId,
      confirmationUserId,
    }) => {
      const rules = [
        // set 1
        {
          expr: 'currentConfirmationStep == undefined && threshold == 1',
          value: TRANSACTION.USER_ACTION_STATUS,
        },
        {
          expr: 'currentConfirmationStep == undefined && approvalCount == 0 && rejectionCount == 0',
          value: [TRANSACTION.USER_ACTION_STATUS.APPROVE, TRANSACTION.USER_ACTION_STATUS.REJECT],
        },
        // if one user approve or execute, what other or same user should do
        {
          expr:
            "(currentConfirmationStep in 'APPROVE REJECT' && (approvalCount + 1) < threshold && rejectionCount == 0) || " +
            "(currentConfirmationStep in 'APPROVE REJECT' && approvalCount == 0 && (rejectionCount + 1) < threshold)",
          value: [TRANSACTION.USER_ACTION_STATUS.APPROVE, TRANSACTION.USER_ACTION_STATUS.REJECT],
        },
        {
          expr: "(currentConfirmationStep == 'APPROVE' && loggedInUserId == confirmationUserId && approvalCount < threshold && rejectionCount == 0)",
          value: [TRANSACTION.USER_ACTION_STATUS.REJECT],
        },
        {
          expr: "(currentConfirmationStep == 'APPROVE' && loggedInUserId == confirmationUserId && approvalCount < threshold && rejectionCount < threshold)",
          value: [TRANSACTION.USER_ACTION_STATUS.REJECT, TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE],
        },
        {
          expr: "(currentConfirmationStep == 'REJECT' && loggedInUserId == confirmationUserId && approvalCount < threshold && rejectionCount < threshold)",
          value: [TRANSACTION.USER_ACTION_STATUS.APPROVE],
        },
        {
          expr: "(currentConfirmationStep == 'APPROVE' && (approvalCount + 1) == threshold && rejectionCount == 0)",
          value: [TRANSACTION.USER_ACTION_STATUS.APPROVE, TRANSACTION.USER_ACTION_STATUS.REJECT, TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE],
        },
        {
          expr: "(currentConfirmationStep == 'REJECT' && approvalCount == 0 && (rejectionCount + 1) == threshold)",
          value: [TRANSACTION.USER_ACTION_STATUS.APPROVE, TRANSACTION.USER_ACTION_STATUS.REJECT, TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE],
        },
        // set 3
        {
          expr: "(currentConfirmationStep == 'APPROVE' && approvalCount == threshold && rejectionCount == 0)",
          value: [TRANSACTION.USER_ACTION_STATUS.REJECT, TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE],
        },
        // set 4
        {
          expr: 'currentConfirmationStep == undefined && (approvalCount + 1) == threshold && (rejectionCount + 1) == threshold',
          value: [TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE, TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE],
        },
      ];
      const defaultAction = [TRANSACTION.USER_ACTION_STATUS.APPROVE, TRANSACTION.USER_ACTION_STATUS.REJECT];
      for (const rule of rules) {
        const isRulePassed = utils.evalExprAndReturnVal(rule.expr, {
          currentConfirmationStep,
          approvalCount,
          rejectionCount,
          threshold,
          loggedInUserId,
          confirmationUserId,
        });
        if (isRulePassed) {
          return rule.value;
        }
      }
      return defaultAction;
    };

    const getTransactionDetails = async ({ transactionId, user }) => {
      const { walletAddress } = user;
      let transactionInfo = await transactionRepository.findTransactionInfoByTransactionId(transactionId);
      if (!transactionInfo) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionInfo = transactionInfo.get({ plain: true });
      const {
        metadata,
        transaction_user_actions: userActions,
        account: { networkId, accountAddress },
      } = transactionInfo;
      let { signingData } = transactionInfo;
      const tags = await entityTaggingService.getResourceTagByEntityIds([transactionId]);

      const safeOwnersResult = await gnosisService.getSafeOwners({ requests: [{ safeAddress: accountAddress, networkId }] });
      const { owners, threshold } = safeOwnersResult[accountAddress][networkId];
      const currentOwner = owners.filter((owner) => owner === walletAddress);
      const currentOwnerSigningAddress = currentOwner[0];

      // handle for approval case
      const approveActions = userActions.filter((userAaction) => userAaction.action === TRANSACTION.USER_ACTION_STATUS.APPROVE);
      // append approve execute object in signin data
      if (approveActions.length + 1 === threshold) {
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
      // handle for rejection case
      const rejectionActions = userActions.filter((userAaction) => userAaction.action === TRANSACTION.USER_ACTION_STATUS.REJECT);
      // append reject execute object in signin data
      if (rejectionActions.length + 1 === threshold) {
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
      // rule based confirmation step removal
      // update in transactionUserAction table.
      tags && tags.length && (transactionInfo.tags = tags);
      return { transactionInfo, signingData };
    };

    const getTransactions = async ({ accountId }) => {
      const transactionInfoList = await transactionRepository.findTransactionsByAccountId(accountId);
      if (!transactionInfoList) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${accountId}`);
      }
      return transactionInfoList;
    };

    const captureTransactionHash = async ({ entityId, data }) => {
      const { transactionHash } = data;
      const transactionAction = await transactionEntityActionLogService.findTransactionActionById(entityId);
      // TODO: validate callData with our callData
      if (!transactionAction) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Sorry, you cant play with our apis');
      }
      if (transactionAction.entityType === 'ACCOUNT') {
        await eventService.publishAppEvent(events.CAPTURE_ACCOUNT_TRANSACTION_HASH, { id: entityId, transactionHash });
      }
    };

    return {
      createTransaction,
      getTransactionDetails,
      captureUserAction,
      getTransactions,
      captureTransactionHash,
      transactionConfirmationEligibility,
    };
  }
);
