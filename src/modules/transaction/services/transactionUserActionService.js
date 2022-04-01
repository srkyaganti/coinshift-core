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

  const getUserActionMapByTransactionIds = async (transactionInitiatorMap) => {
    const transactionIds = Array.from(transactionInitiatorMap.keys());
    const transactionUserActions = await transactionUserActionRepository.findAllBy(
      ['id', 'transactionId', 'userId', 'signingAddress', 'signature', 'action'],
      {
        transactionId: transactionIds,
      }
    );
    const userActionMap = new Map();
    for (let transactionUserAction of transactionUserActions) {
      transactionUserAction = transactionUserAction.get({ plain: true });
      const transactionInitiator = transactionInitiatorMap.get(transactionUserAction.transactionId);
      const isInitiator = transactionInitiator.userId === transactionUserAction.userId;
      transactionUserAction.initiator = isInitiator;
      transactionUserAction.executor = [TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE, TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE].includes(
        transactionUserAction.action
      );
      if (!userActionMap.has(transactionUserAction.transactionId)) {
        userActionMap.set(transactionUserAction.transactionId, [transactionUserAction]);
      } else {
        userActionMap.set(transactionUserAction.transactionId, [...userActionMap.get(transactionUserAction.transactionId), transactionUserAction]);
      }
    }
    return userActionMap;
  };

  return {
    createTransactionUser,
    updateTransactionUser,
    getUserActionMapByTransactionIds,
    getUserActionsForTransactionId,
    getUserActionByUserIdTransactionIdAction,
  };
});
