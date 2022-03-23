const { omit } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define('transactionOperationService', ({ transactionOperationRepository }) => {
  const createTransactionOperation = async (data) => transactionOperationRepository.create(data);

  const createTransactionOperations = async ({ transactionId, operations }) => {
    const data = operations.map((operation) => ({
      type: operation.type,
      groupId: operation?.groupId,
      details: omit(['type', 'groupId'], operation),
      transactionId,
    }));
    return transactionOperationRepository.bulkCreate(data);
  };

  const getOperationsByTransactionIds = async (transactionIds) => {
    const transactionOperations = await transactionOperationRepository.findAllBy(['transactionId', 'type', 'details'], {
      transactionId: transactionIds,
    });
    const transactionOperationsMap = new Map();
    transactionOperations.forEach((transactionOperation) => {
      transactionOperation = transactionOperation.get({ plain: true });
      const attributes = omit(['transactionId', 'createdBy', 'updatedBy', 'isActive'], transactionOperation);
      if (!transactionOperationsMap.has(transactionOperation.transactionId)) {
        transactionOperationsMap.set(transactionOperation.transactionId, [attributes]);
      } else {
        transactionOperationsMap.set(transactionOperation.transactionId, [
          ...transactionOperationsMap.get(transactionOperation.transactionId),
          attributes,
        ]);
      }
    });
    return transactionOperationsMap;
  };

  return { createTransactionOperation, createTransactionOperations, getOperationsByTransactionIds };
});
