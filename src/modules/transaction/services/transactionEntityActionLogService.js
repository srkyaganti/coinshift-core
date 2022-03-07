const { define } = require('src/containerHelper');

module.exports = define('transactionEntityActionLogService', ({ transactionEntityActionLogRepository }) => {
  const createBulkTransactionAction = async (data) => transactionEntityActionLogRepository.bulkCreate(data);

  const executeTransactionAction = async (entityId) => transactionEntityActionLogRepository.update('EXECUTE', entityId);

  const completeTransactionAction = async (entityId) => transactionEntityActionLogRepository.update('COMPLETE', entityId);

  const findTransactionActionById = async (entityId) =>
    transactionEntityActionLogRepository.findBy(['entityId', 'entityType', 'callData'], { entityId });

  const findTransactionActionByIds = async (entityIds) =>
    transactionEntityActionLogRepository.findAllBy(['entityId', 'entityType', 'callData'], { entityId: { entityIds } });

  return { createBulkTransactionAction, findTransactionActionByIds, executeTransactionAction, completeTransactionAction, findTransactionActionById };
});
