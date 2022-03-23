const { omit } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define(
  'transactionOperationService',
  ({ logger, eventService, transactionOperationRepository, constants: { events, TRANSACTION } }) => {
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

    const syncOwnerManagement = async ({ id: transactionId, accountId, organisationId }) => {
      const transactionOperations = await transactionOperationRepository.findAllBy(['id', 'transactionId', 'type', 'details'], { transactionId });
      const ownerOperations = [
        TRANSACTION.OPERATIONS.ADD_OWNER,
        TRANSACTION.OPERATIONS.ADD_OWNER_WITH_THRESHOLD,
        TRANSACTION.OPERATIONS.REMOVE_OWNER,
        TRANSACTION.OPERATIONS.REPLACE_OWNER,
        TRANSACTION.OPERATIONS.CHANGE_THRESHOLD,
      ];
      console.log(transactionOperations, ownerOperations);
      for (const transactionOperation of transactionOperations) {
        if (ownerOperations.includes(transactionOperation.type)) {
          const data = { operationType: transactionOperation.type, operation: transactionOperation.details, accountId, organisationId };
          logger.info(
            `Sync owner action ${JSON.stringify(data)} for transactionId :: ${transactionId} with transactionOperationId :: ${
              transactionOperation.id
            }`
          );
          await eventService.publishAppEvent([events.OWNER_OPERATION], data);
        }
      }
    };

    return { createTransactionOperation, createTransactionOperations, getOperationsByTransactionIds, syncOwnerManagement };
  }
);
