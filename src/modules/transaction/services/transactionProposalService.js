const { isNil, propEq, find } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define(
  'transactionProposalService',
  ({
    transactionUserService,
    transactionService,
    transactionRepository,
    transactionUtilService,
    CustomError,
    constants: { RUNTIME_ERROR, TRANSACTION, INVALID_REQUEST },
    logger,
    userAccountOrgUtilService,
  }) => {
    const _proposalApprove = async (data) => {
      await transactionUserService.createTransactionUser(data);
      data.action = TRANSACTION.USER_ACTION_STATUS.APPROVE;
      await transactionUserService.createTransactionUser(data);
      await transactionService.updateTransactionStatus(
        { executionStatus: TRANSACTION.EXECUTION_STATUS.CREATED, createdBy: data.userId, createdAt: Date.now() },
        data.transactionId
      );
    };

    const _proposalReject = async (data) => {
      await transactionUserService.createTransactionUser(data);
      await transactionService.updateTransactionStatus({ executionStatus: TRANSACTION.EXECUTION_STATUS.DISCARD }, data.transactionId);
    };
    const _actionStrategy = (strategyName) => {
      const stategies = [
        { name: 'proposal_approve', strategy: _proposalApprove },
        { name: 'proposal_reject', strategy: _proposalReject },
      ];
      const strategy = find(propEq('name', strategyName.toLowerCase()))(stategies);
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
      let { signature } = body;
      const originalSignature = signature;
      const {
        id: loggedInUserId,
        walletAddress,
        organisation: { id: organisationId },
      } = loggedInUser;
      // validations
      const transactionDetails = await transactionRepository.findBy(['id', 'accountId', 'executionStatus', 'signingData', 'metadata'], {
        id: transactionId,
      });
      if (!transactionDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      const userAccountOrg = await userAccountOrgUtilService.getUserAccountOrgByUserIdAccountIdOrgId(
        loggedInUserId,
        transactionDetails.accountId,
        organisationId
      );
      const isSigner = userAccountOrg?.isSigner;
      if (!isSigner) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `You have no rights to take approval or reject action on transaction`);
      }
      const { signingData } = transactionDetails;
      const safeTransactionHash = signingData?.defaultSigningStrategy?.[TRANSACTION.USER_ACTION_STATUS.APPROVE]?.data;
      if ([TRANSACTION.USER_ACTION_STATUS.PROPOSAL_APPROVE].includes(action)) {
        signature = await transactionUtilService.transactionSignatureVerification({
          signature,
          originalSignature,
          safeTransactionHash,
          walletAddress,
        });
      }
      const transactionUserAction = {
        transactionId: transactionDetails.id,
        userId: loggedInUserId,
        signingAddress: walletAddress,
        action,
        signature,
        notes,
      };
      const strategyService = _actionStrategy(action);
      try {
        const result = strategyService.strategy(transactionUserAction);
        return result;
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
