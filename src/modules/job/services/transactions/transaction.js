const { define } = require('src/containerHelper');

module.exports = define('transactionJob', ({ accountService, transactionHistoryService, constants: { TRANSACTION }, config, logger }) => {
  const _getAccounts = async ({ type }) => {
    switch (type) {
      case TRANSACTION.ORIGIN.SUPERFLUID: {
        return accountService.getAccountsToSyncActiveSuperfluidTransactions();
      }
      default: {
        const accounts = await accountService.getAccountsToSyncPastTransactions();
        if (config.historicTransactionSyncConfig[TRANSACTION.ORIGIN.ZAPPER].enableFiltering) {
          logger.info(
            `Only enabling zapper syncing for ${config.historicTransactionSyncConfig[TRANSACTION.ORIGIN.ZAPPER].filteredAccountIds} accounts`
          );
          return accounts.filter((account) =>
            config.historicTransactionSyncConfig[TRANSACTION.ORIGIN.ZAPPER].filteredAccountIds.includes(account.id)
          );
        }
        return accounts;
      }
    }
  };

  const pullPastTransactions = async (type) => {
    const accounts = await _getAccounts({ type });
    const accountsPlain = accounts.map((account) => account.get({ plain: true }));
    for (const { id: accountId, accountAddress, networkId } of accountsPlain) {
      await transactionHistoryService.pullTransactionHistoryBySafeAddress({ accountId, accountAddress, networkId, type });
    }
  };

  return { pullPastTransactions };
});
