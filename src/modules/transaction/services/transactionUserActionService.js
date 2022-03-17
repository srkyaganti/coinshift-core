const { define } = require('src/containerHelper');

module.exports = define('transactionUserService', ({ transactionUserActionRepository }) => {
  const createTransactionUser = async (data) => transactionUserActionRepository.create(data);

  const updateTransactionUser = async (data, userId, transactionId) => transactionUserActionRepository.update(data, userId, transactionId);

  const getUserActionsForTransactionId = async (transactionId) =>
    transactionUserActionRepository.findAllBy(['id', 'transactionId', 'userId', 'signingAddress', 'signature', 'action'], { transactionId });

  const getUserActionByUserIdTransactionId = async (userId, transactionId) =>
    transactionUserActionRepository.findBy(['id', 'transactionId', 'userId', 'signingAddress', 'signature', 'action'], { transactionId, userId });

  return { createTransactionUser, updateTransactionUser, getUserActionsForTransactionId, getUserActionByUserIdTransactionId };
});
