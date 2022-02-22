const { define } = require('src/containerHelper');

module.exports = define('TransactionOperationervice', ({ transactionOperationRepository }) => {
  const createTransactionOperation = async (data) => transactionOperationRepository.create(data);

  return { createTransactionOperation };
});
