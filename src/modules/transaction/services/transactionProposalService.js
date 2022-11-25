const { isNil, propEq, find } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define(
  'transactionProposalService',
  ({
    transactionUserService,
    transactionService,
    transactionRepository,
    CustomError,
    transactionDecorator: { transaction },
    gnosisService,
    transactionOperationRepository,
    constants: { RUNTIME_ERROR, TRANSACTION, INVALID_REQUEST, notifications },
    logger,
    eventService,
    accountService,
    evmDataDecodingService,
    transactionUtilService,
    accountRepository,
    userRepository,
  }) => {
    const _decodeSigningData = async (signingData, accountAddress, networkId) => {
      let decodeRequest = null;
      if (signingData?.defaultSigningStrategy?.APPROVE_EXECUTE) {
        const approveExecute = signingData.defaultSigningStrategy.APPROVE_EXECUTE;
        const encodedData = approveExecute.calldata;
        decodeRequest = {
          to: accountAddress,
          value: approveExecute.value,
          data: encodedData,
          networkId,
          from: null,
        };
      } else if (signingData?.eip712SigningStrategy?.APPROVE) {
        const eip712ApproveOpr = signingData.eip712SigningStrategy.APPROVE;
        const eip71ApproveData = JSON.parse(eip712ApproveOpr.data);
        const eip71AMsg = eip71ApproveData.message;
        decodeRequest = {
          to: eip71AMsg.to,
          value: eip71AMsg.value,
          data: eip71AMsg.data,
          networkId,
          from: null,
        };
      }
      return decodeRequest ? evmDataDecodingService.decode(decodeRequest) : null;
    };

    const _proposalApprove = async ({ transactionUserAction: data, transactionDetails }) => {
      // generate SigninData
      const { transactionId } = data;
      const transactionObj = { executionStatus: TRANSACTION.EXECUTION_STATUS.PROPOSAL, createdBy: data.userId, createdAt: Date.now() };
      const transactionOperations = await transactionOperationRepository.findAllBy(['type', 'details'], { transactionId });

      const operations = await transactionUtilService.decorateOperations({
        networkId: transactionDetails.account.networkId,
        operations: transactionOperations.map(({ type, details }) => ({
          type,
          token: {
            address: details.token?.address,
            decimal: details.token?.decimal,
          },
          tokenAddress: details.token?.address,
          ...details,
        })),
      });

      const encodeTransactionActionsSignatureDataResponse = await gnosisService.encodeTransactionActionsSignatureData({
        operations,
        networkId: transactionDetails.account.networkId,
        safeAddress: transactionDetails.account.accountAddress,
        accountId: transactionDetails.accountId,
        walletAddress: data.signingAddress,
        organisationId: transactionDetails.organisationId,
        transactionType: transactionDetails.transactionType,
      });

      transactionObj.metadata = encodeTransactionActionsSignatureDataResponse.metadata;
      const nonce = transactionObj.metadata?.input?.APPROVE?.nonce;
      transactionObj.signingData = encodeTransactionActionsSignatureDataResponse.signingData;
      // inject decoding!
      transactionObj.metadata.decodedInput = await _decodeSigningData(
        transactionObj.signingData,
        transactionDetails.account.accountAddress,
        transactionDetails.account.networkId
      );

      // for WalletConnect txns
      if (operations.length === 1) {
        transactionObj.metadata.appMeta = operations[0].metaInfo?.appMeta;
      }

      await transaction(async () => {
        await transactionUserService.captureOrReplaceAction([data]);
        await transactionService.updateTransactionMetadata(transactionObj, data.transactionId);
        await accountService.captureNonce({ accountId: transactionDetails.accountId, nonce });
      })();
      for (const [singinStrategy, execTransactionSigningDataItem] of Object.entries(encodeTransactionActionsSignatureDataResponse.signingData)) {
        if (singinStrategy === 'eip712SigningStrategy') {
          for (const [actionName, confirmationObj] of Object.entries(execTransactionSigningDataItem)) {
            transactionObj.signingData[singinStrategy][actionName] = [data.signingAddress, confirmationObj];
          }
        }
      }
      return { signingData: transactionObj.signingData };
    };

    const _proposalDiscard = async ({ transactionUserAction: data, transactionDetails }) => {
      await transactionUserService.createTransactionUser(data);
      await transactionService.updateTransactionMetadata({ executionStatus: TRANSACTION.EXECUTION_STATUS.DISCARD }, data.transactionId);
      const eventName = TRANSACTION.USER_ACTION_STATUS.PROPOSAL_DISCARD;
      const message = await transactionUtilService.getNotificationMessage({
        action: eventName,
        executionStatus: TRANSACTION.EXECUTION_STATUS.DISCARD,
        transactionType: transactionDetails.transactionType,
        userId: data.userId,
        transactionDetails,
      });
      // create transaction or proposal
      await eventService.publishAppEvent(eventName, {
        account: { id: transactionDetails.accountId, ...transactionDetails.account },
        user: { id: data.userId },
        organisation: { id: transactionDetails.organisationId },
        transaction: { id: transactionDetails.id },
        notificationType: notifications.NOTIFICATION_TYPES.PUSH,
        // TODO: fix this by changing the template in Notification Config.
        message,
      });
    };
    const _actionStrategy = (strategyName) => {
      const strategies = [
        { name: 'proposal_approve', strategy: _proposalApprove },
        { name: 'proposal_discard', strategy: _proposalDiscard },
      ];
      const strategy = find(propEq('name', strategyName.toLowerCase()))(strategies);
      if (isNil(strategy)) {
        logger.error(`Please define the strategy as approve or reject`);
        throw new CustomError(
          INVALID_REQUEST.code,
          INVALID_REQUEST.status,
          `Please define the strategy as PROPOSAL_APPROVE or PROPOSAL_REJECT. Recieved strategy name - ${strategyName}`
        );
      }
      return strategy;
    };

    const createProposalUserAction = async ({ transactionId, body, loggedInUser }) => {
      const { action, notes } = body;
      const {
        id: loggedInUserId,
        walletAddress,
        organisation: { id: organisationId },
      } = loggedInUser;
      // validations
      let transactionDetails = await transactionRepository.findTransactionInfoByTransactionId(transactionId);
      if (!transactionDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction does not exist for given ${transactionId}`);
      }
      if (transactionDetails.executionStatus !== TRANSACTION.EXECUTION_STATUS.PROPOSAL) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction moved to queue`);
      }
      transactionDetails = transactionDetails.get({ plain: true });

      const account = await accountRepository.findBy(['accountAddress', 'networkId'], { id: transactionDetails.accountId });
      const user = await userRepository.findBy(['walletAddress'], { id: loggedInUserId });

      const isSigner = await gnosisService.isSigner(account.accountAddress, account.networkId, user.walletAddress);

      // Only Signer or Proposer can discard a Proposal
      if (action === TRANSACTION.USER_ACTION_STATUS.PROPOSAL_APPROVE && !isSigner) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `You are not eligible to approve or discard this transaction`);
      } else if (loggedInUserId !== transactionDetails.proposedBy && !isSigner) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `You are not eligible to approve or discard this transaction`);
      }

      const transactionUserAction = {
        transactionId: transactionDetails.id,
        userId: loggedInUserId,
        signingAddress: walletAddress,
        action,
        notes,
      };
      const strategyService = _actionStrategy(action);
      try {
        return strategyService.strategy({
          transactionUserAction,
          transactionDetails: { ...transactionDetails, organisationId },
        });
      } catch (err) {
        logger.error(`Something went wrong `, err.stack);
        throw new CustomError(INVALID_REQUEST.code, INVALID_REQUEST.status, err.message);
      }
    };

    return {
      createProposalUserAction,
    };
  }
);
