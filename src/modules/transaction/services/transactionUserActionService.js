const { define } = require('src/containerHelper');

module.exports = define('transactionUserService', ({ transactionUserActionRepository }) => {
  const createTransactionUser = async (data) => transactionUserActionRepository.create(data);

  const updateTransactionUser = async (data, userId, transactionId) => transactionUserActionRepository.update(data, userId, transactionId);

  const getUserActionsForTransactionId = async (transactionId) =>
    transactionUserActionRepository.findAllBy(['id', 'transactionId', 'userId', 'signingAddress', 'signature', 'action'], { transactionId });

  const getUserActionByUserIdTransactionId = async (userId, transactionId) =>
    transactionUserActionRepository.findBy(['id', 'transactionId', 'userId', 'signingAddress', 'signature', 'action'], { transactionId, userId });

  const getUserActionMapByTransactionIds = async (transactionIds) => {
    const transactionUserActions = await transactionUserActionRepository.findAllBy(
      ['id', 'transactionId', 'userId', 'signingAddress', 'signature', 'action'],
      {
        transactionId: transactionIds,
      }
    );
    const userActionMap = new Map();
    for (const transactionUserAction of transactionUserActions) {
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
    getUserActionByUserIdTransactionId,
  };
});
