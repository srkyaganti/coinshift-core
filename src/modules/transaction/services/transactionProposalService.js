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
    userAccountOrgUtilService,
    accountService,
  }) => {
    const _proposalApprove = async ({ transactionUserAction: data, transactionDetails }) => {
      // generate SigninData
      const { transactionId } = data;
      const transactionObj = { executionStatus: TRANSACTION.EXECUTION_STATUS.PROPOSAL, createdBy: data.userId, createdAt: Date.now() };
      const transactionOperations = await transactionOperationRepository.findAllBy(['type', 'details'], { transactionId });
      const operations = transactionOperations.map((transactionOperation) => ({
        type: transactionOperation.type,
        to: transactionOperation.details.to,
        amount: transactionOperation.details.amount,
        token: {
          address: transactionOperation.details.token.address,
          decimal: transactionOperation.details.token.decimal,
        },
        networkId: transactionDetails.account.networkId,
        ...(transactionDetails.transactionType === TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT
          ? { flowType: transactionOperation.details.flowType, flowRate: transactionOperation.details.flowRate }
          : {}),
      }));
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
      // create transaction or proposal
      const eventName = TRANSACTION.USER_ACTION_STATUS.PROPOSAL_DISCARD;
      await eventService.publishAppEvent(eventName, {
        account: { id: transactionDetails.accountId, ...transactionDetails.account },
        user: { id: data.userId },
        organisation: { id: transactionDetails.organisationId },
        transaction: { id: transactionDetails.id },
        notificationType: notifications.NOTIFICATION_TYPES.PUSH,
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
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      if (transactionDetails.executionStatus !== TRANSACTION.EXECUTION_STATUS.PROPOSAL) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction moved to queue`);
      }
      transactionDetails = transactionDetails.get({ plain: true });
      const userAccountOrg = await userAccountOrgUtilService.getUserAccountOrgByUserIdAccountIdOrgId(
        loggedInUserId,
        transactionDetails.accountId,
        organisationId
      );
      // fix
      if (!userAccountOrg?.account?.accountAddress) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `You have no rights to take approval or reject action on transaction`);
      }
      const isSigner = await gnosisService.isSigner(
        userAccountOrg.account.accountAddress,
        userAccountOrg.account.networkId,
        userAccountOrg.user_organisation.user.walletAddress
      );
      if (!isSigner) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `You have no rights to take approval or reject action on transaction`);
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
