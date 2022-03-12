const { define } = require('src/containerHelper');

module.exports = define('transactionOperationService', ({ transactionOperationRepository }) => {
  const createTransactionOperation = async (data) => transactionOperationRepository.create(data);

  const createTransactionOperations = async ({ transactionId, operations }) => {
    const data = operations.map((operation) => ({ ...operation, transactionId }));
    return transactionOperationRepository.bulkCreate(data, { ignoreDuplicates: true });
  };

  return { createTransactionOperation, createTransactionOperations };
});
