const { omit } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define(
  'transactionHistoryService',
  ({
    accountService,
    transactionDecorator: { transaction },
    transactionRepository,
    transactionOperationRepository,
    logger,
    zapperApiIntegrationService,
    transactionUtilService,
  }) => {
    const pullTransactionHistoryBySafeAddress = async (safeAddress) => {
      const account = await accountService.findAccountByAccountAddress(safeAddress);
      if (!account) {
        logger.error('Account not found');
        return;
      }
      const { networkId, id: accountId } = account.get({ plain: true });
      const { transactionTransformerList: transactionHistory } = await zapperApiIntegrationService.getTransactionHistory(safeAddress, networkId);
      const hashList = transactionHistory.map((transactionItem) => transactionItem.transactionHash);
      const transactionHashes = await transactionUtilService.getAllTransactionHash(hashList);
      for (const transactionItem of transactionHistory) {
        if (transactionHashes.includes(transactionItem.transactionHash)) {
          logger.info(`Transaction Hash already captured :: ${transactionItem.transactionHash}`);
          continue;
        }
        transactionItem.accountId = accountId;
        let { transactionOperations } = transactionItem;
        const transactionObj = omit(['transactionOperations'], transactionItem);
        await transaction(async () => {
          const transactionCreated = await transactionRepository.create(transactionObj);
          transactionOperations = transactionOperations.map((transactionOperation) => ({
            ...transactionOperation,
            transactionId: transactionCreated.id,
          }));
          await transactionOperationRepository.bulkCreate(transactionOperations);
        })();
      }
    };

    return { pullTransactionHistoryBySafeAddress };
  }
);
