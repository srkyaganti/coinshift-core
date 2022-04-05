const { isNil, propEq, find } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define(
  'transactionProposalService',
  ({
    transactionUserService,
    transactionService,
    transactionRepository,
    CustomError,
    constants: { RUNTIME_ERROR, TRANSACTION, INVALID_REQUEST },
    logger,
  }) => {
    const _proposalApprove = async (data) => {
      await transactionUserService.createTransactionUser(data);
      await transactionService.updateTransactionStatus(
        { executionStatus: TRANSACTION.EXECUTION_STATUS.CREATED, initiatedBy: data.userId, initiatedAt: Date.now() },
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
      const { action, notes, signature } = body;
      const { id: loggedInUserId, walletAddress } = loggedInUser;
      // validations
      const transactionDetails = await transactionRepository.findBy(['id', 'accountId', 'executionStatus', 'signingData', 'metadata'], {
        id: transactionId,
      });
      if (!transactionDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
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
