const { omit } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define(
  'transactionOperationService',
  ({ logger, eventService, transactionOperationRepository, tokenPricesService, bigNumber, constants: { events, TRANSACTION } }) => {
    const createTransactionOperation = async (data) => transactionOperationRepository.create(data);

    const createTransactionOperations = async ({ transactionId, operations }) => {
      const data = operations.map((operation) => ({
        type: operation.type,
        details: omit(['type'], operation),
        transactionId,
        metaInfo: operation?.metaInfo,
        transactionOperationId: operation?.transactionOperationId,
      }));
      return transactionOperationRepository.bulkCreate(data);
    };

    const getOperationsByTransactionIds = async (transactionIds, transactionFiatBalanceMap) => {
      const transactionOperations = await transactionOperationRepository.findAllByWithoutPagination(['transactionId', 'type', 'details'], {
        transactionId: transactionIds,
      });
      const transactionOperationsMap = new Map();
      transactionOperations.forEach((transactionOperation) => {
        transactionOperation = transactionOperation.get({ plain: true });
        if ([TRANSACTION.OPERATIONS.ERC20_OUTGOING, TRANSACTION.OPERATIONS.ERC20_INCOMING].includes(transactionOperation.type)) {
          const fiatBalance = transactionOperation?.details?.fiatBalance ?? 0;
          if (transactionFiatBalanceMap.has(transactionOperation.transactionId)) {
            const totalFiatBalance = bigNumber.add(transactionFiatBalanceMap.get(transactionOperation.transactionId), fiatBalance).toFixed(5);
            transactionFiatBalanceMap.set(transactionOperation.transactionId, totalFiatBalance);
          } else {
            transactionFiatBalanceMap.set(transactionOperation.transactionId, bigNumber.wrap(fiatBalance).toFixed(5));
          }
        }
        if (!transactionOperationsMap.has(transactionOperation.transactionId)) {
          transactionOperationsMap.set(transactionOperation.transactionId, [transactionOperation]);
        } else {
          transactionOperationsMap.set(transactionOperation.transactionId, [
            ...transactionOperationsMap.get(transactionOperation.transactionId),
            transactionOperation,
          ]);
        }
      });
      return transactionOperationsMap;
    };

    const syncOwnerManagement = async ({ transaction, transactionHash, account }) => {
      const { id: transactionId, accountId, organisationId, transactionType } = transaction;
      const transactionOperations = await transactionOperationRepository.findAllBy(['id', 'transactionId', 'type', 'details'], {
        transactionId,
      });
      const ownerOperations = [
        TRANSACTION.OPERATIONS.ADD_OWNER,
        TRANSACTION.OPERATIONS.ADD_OWNER_WITH_THRESHOLD,
        TRANSACTION.OPERATIONS.REMOVE_OWNER,
        TRANSACTION.OPERATIONS.REPLACE_OWNER,
        TRANSACTION.OPERATIONS.CHANGE_THRESHOLD,
      ];
      for (const transactionOperation of transactionOperations) {
        if (ownerOperations.includes(transactionOperation.type)) {
          const eventData = {
            operationType: transactionOperation.type,
            operation: transactionOperation.details,
            accountId,
            organisationId,
            transactionHash,
            transactionId,
            transactionType,
            account,
          };
          logger.info(
            `Sync owner action ${JSON.stringify(eventData)} for transactionId :: ${transactionId} with transactionOperationId :: ${
              transactionOperation.id
            }`
          );
          await eventService.publishAppEvent([events.OWNER_OPERATION], eventData);
        }
      }
    };

    const syncTransactionOperations = async ({ id: transactionId }) => {
      const transactionOperations = await transactionOperationRepository.findAllBy(['id', 'transactionId', 'type', 'details'], { transactionId });
      for (const transactionOperation of transactionOperations) {
        if ([TRANSACTION.OPERATIONS.ERC20_OUTGOING].includes(transactionOperation.type)) {
          const data = { operation: transactionOperation.details, transactionOperationId: transactionOperation.id };
          logger.info(
            `Capture fiatValue ${JSON.stringify(data)} for transactionId :: ${transactionId} with transactionOperationId :: ${
              transactionOperation.id
            }`
          );
          await eventService.publishAppEvent([events.TRANSFER_OPERATION], data);
        }
      }
    };

    const captureTransactionMetadataEventHandler = async ({ data }) => {
      const { operation, transactionOperationId } = data;
      const {
        token: { address },
        amount,
        networkId,
      } = operation;
      const fiatConversionRate = await tokenPricesService.getPricesByNetworkIdTokenAddress({ networkId, tokenAddress: address });
      const fiatBalance = fiatConversionRate * amount;
      operation.fiatConversion = fiatConversionRate;
      operation.fiatBalance = fiatBalance;
      // await transactionOperationRepository.update({ details: operation }, transactionOperationId);
    };

    const findTransferOperationsByTransactionId = async ({ transactionId }) =>
      transactionOperationRepository.findAllBy(['id', 'details'], { transactionId });

    const bulkCreateTxOperationMetadata = async (data) => transactionOperationRepository.bulkCreateWithOperationMetadata(data);

    // Alert :: Dont use this
    const deleteByTransactionId = async (transactionId) => transactionOperationRepository.deleteByTransactionId(transactionId);

    return {
      captureTransactionMetadataEventHandler: eventService.subscribeToAppEvent([events.TRANSFER_OPERATION], captureTransactionMetadataEventHandler),
      createTransactionOperation,
      createTransactionOperations,
      getOperationsByTransactionIds,
      syncOwnerManagement,
      syncTransactionOperations,
      findTransferOperationsByTransactionId,
      bulkCreateTxOperationMetadata,
      deleteByTransactionId,
    };
  }
);
