const { define } = require('src/containerHelper');

module.exports = define('transactionUserService', ({ transactionUserActionRepository, constants: { TRANSACTION } }) => {
  const createTransactionUser = async (data) => transactionUserActionRepository.create(data);

  const updateTransactionUser = async (data, userId, transactionId) => transactionUserActionRepository.update(data, userId, transactionId);

  const getUserActionsForTransactionId = async (transactionId) =>
    transactionUserActionRepository.findAllBy(['id', 'transactionId', 'userId', 'signingAddress', 'signature', 'action'], { transactionId });

  const getUserActionByUserIdTransactionIdAction = async (userId, transactionId, action) =>
    transactionUserActionRepository.findBy(['id', 'transactionId', 'userId', 'signingAddress', 'signature', 'action'], {
      transactionId,
      userId,
      action,
    });

  const getUserActionCountByTransactionIds = async (transactionInitiatorMap) => {
    const transactionIds = Array.from(transactionInitiatorMap.keys());
    const transactionUserActions = await transactionUserActionRepository.findAllBy(
      ['id', 'transactionId', 'userId', 'signingAddress', 'signature', 'action'],
      {
        transactionId: transactionIds,
      }
    );
    const transactionMap = {};
    for (let transactionUserAction of transactionUserActions) {
      transactionUserAction = transactionUserAction.get({ plain: true });
      transactionUserAction.executor = [TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE, TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE].includes(
        transactionUserAction.action
      );
      const isApproved = [TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE, TRANSACTION.USER_ACTION_STATUS.APPROVE].includes(
        transactionUserAction.action
      );
      const isRejected = [TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE, TRANSACTION.USER_ACTION_STATUS.REJECT].includes(
        transactionUserAction.action
      );
      if (isApproved) {
        if (transactionMap[transactionUserAction.transactionId]) {
          if (!transactionMap[transactionUserAction.transactionId]?.approvedCount) {
            transactionMap[transactionUserAction.transactionId] = { approvedCount: new Set([transactionUserAction.userId]) };
          } else {
            transactionMap[transactionUserAction.transactionId].approvedCount.add(transactionUserAction.userId);
          }
        } else {
          transactionMap[transactionUserAction.transactionId] = { approvedCount: new Set([transactionUserAction.userId]) };
        }
      }
      if (isRejected) {
        if (transactionMap[transactionUserAction.transactionId]) {
          if (!transactionMap[transactionUserAction.transactionId]?.rejectedCount) {
            transactionMap[transactionUserAction.transactionId] = { rejectedCount: new Set([transactionUserAction.userId]) };
          } else {
            transactionMap[transactionUserAction.transactionId].rejectedCount.add(transactionUserAction.userId);
          }
        } else {
          transactionMap[transactionUserAction.transactionId] = { rejectedCount: new Set([transactionUserAction.userId]) };
        }
      }
    }
    return transactionMap;
  };

  return {
    createTransactionUser,
    updateTransactionUser,
    getUserActionCountByTransactionIds,
    getUserActionsForTransactionId,
    getUserActionByUserIdTransactionIdAction,
  };
});
