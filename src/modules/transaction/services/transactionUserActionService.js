const { define } = require('src/containerHelper');

module.exports = define('transactionUserService', ({ transactionUserActionRepository }) => {
  const createTransactionUser = async (data) => transactionUserActionRepository.create(data);

  const getUserActionsForTransactionId = async (transactionId) =>
    transactionUserActionRepository.findAllBy(['id', 'transactionId', 'userId', 'signingAddress', 'signature', 'action'], { transactionId });

  return { createTransactionUser, getUserActionsForTransactionId };
});
