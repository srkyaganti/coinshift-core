const { define } = require('src/containerHelper');

module.exports = define('transactionOperationService', ({ transactionOperationRepository }) => {
  const createTransactionOperation = async (data) => transactionOperationRepository.create(data);

  return { createTransactionOperation };
});
