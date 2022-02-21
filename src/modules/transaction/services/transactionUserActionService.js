const { define } = require('src/containerHelper');

module.exports = define('transactionUserService', ({ transactionUserActionRepository }) => {
  const createTransactionUser = async (data) => transactionUserActionRepository.create(data);

  return { createTransactionUser };
});
