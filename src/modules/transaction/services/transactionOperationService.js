const { omit } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define('transactionOperationService', ({ transactionOperationRepository }) => {
  const createTransactionOperation = async (data) => transactionOperationRepository.create(data);

  const createTransactionOperations = async ({ transactionId, operations }) => {
    const data = operations.map((operation) => ({ type: operation.type, details: omit(['type'], operation), transactionId }));
    return transactionOperationRepository.bulkCreate(data);
  };

  return { createTransactionOperation, createTransactionOperations };
});
