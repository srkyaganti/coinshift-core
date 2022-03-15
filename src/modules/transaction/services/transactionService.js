const { define } = require('src/containerHelper');
const xss = require('xss');

module.exports = define(
  'transactionService',
  ({
    accountService,
    config,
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
        autoApprovedSignature = web3.web3.abi.encodeParameters(['address', 'uint256', 'uint8'], [owner, 0, 1]);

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
      const { owners, threshold } = safeOwnersResult[accountAddress][networkId];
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
      } else {
        // generate calldata for submitting to blockchain for execution
        // get tx user action detail
        const userActions = await transactionUserService.getUserActionsForTransactionId(transactionDetails.id);
        const approveActions = userActions.filter((e) => e.action === TRANSACTION.USER_ACTION_STATUS.APPROVE);
        const rejectActions = userActions.filter((e) => e.action === TRANSACTION.USER_ACTION_STATUS.APPROVE);

        const { signingData: execTransactionSigningData } = await gnosisService.encodeExecTransactionCallData({
          networkId,
          safeAddress: accountAddress,
          transaction: transactionDetails,
          transactionUserActions: userActions,
        });

        const { signingData } = transactionDetails;

        // build approve execute for last user to execute the transaction
        if (approveActions.length + 1 === threshold) {
          for (const [singinStrategy, execTransactionSigningDataItem] of Object.entries(execTransactionSigningData)) {
            for (const [actionName, confirmationObj] of Object.entries(execTransactionSigningDataItem)) {
              if (actionName === TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE) {
                signingData[singinStrategy][actionName] = {};
                signingData[singinStrategy][actionName] = confirmationObj;
              }
            }
          }
        }
        // build reject execute for last user to execute the transaction
        if (rejectActions.length + 1 === threshold) {
          for (const [singinStrategy, execTransactionSigningDataItem] of Object.entries(execTransactionSigningData)) {
            for (const [actionName, confirmationObj] of Object.entries(execTransactionSigningDataItem)) {
              if (actionName === TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE) {
                signingData[singinStrategy][actionName] = {};
                signingData[singinStrategy][actionName] = confirmationObj;
              }
            }
          }
        }
        const updateTransactionData = { signingData };
        await transactionRepository.update(updateTransactionData, transactionId);
      }
    };

    const getTransactionDetails = async ({ transactionId }) => {
      let transactionInfo = await transactionRepository.findTransactionInfoByTransactionId(transactionId);
      if (!transactionInfo) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionInfo = transactionInfo.get({ plain: true });
      const tags = await entityTaggingService.getResourceTagByEntityIds([transactionId]);
      tags && tags.length && (transactionInfo.tags = tags);
      return transactionInfo;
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

    return { createTransaction, getTransactionDetails, captureUserAction, getTransactions, captureTransactionHash };
  }
);
