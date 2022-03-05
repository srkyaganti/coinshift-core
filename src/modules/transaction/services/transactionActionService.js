const { define } = require('src/containerHelper');

module.exports = define('transactionActionService', ({ transactionActionRepository }) => {
  const createBulkTransactionAction = async (data) => transactionActionRepository.bulkCreate(data);

  const executeTransactionAction = async (entityId) => transactionActionRepository.update('EXECUTE', entityId);

  const completeTransactionAction = async (entityId) => transactionActionRepository.bulkCreate('COMPLETE', entityId);

  const findTransactionActionById = async (entityId) => transactionActionRepository.findBy(['entityId', 'entityType', 'callData'], { entityId });

  return { createBulkTransactionAction, executeTransactionAction, completeTransactionAction, findTransactionActionById };
});
