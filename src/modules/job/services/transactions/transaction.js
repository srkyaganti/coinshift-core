const { define } = require('src/containerHelper');

module.exports = define('transactionJob', ({ lock, accountService, transactionHistoryService, constants: { TRANSACTION } }) => {
  const _getAccounts = async ({ type }) => {
    switch (type) {
      case TRANSACTION.ORIGIN.SUPERFLUID: {
        return accountService.getAccountsToSyncActiveSuperfluidTransactions();
      }
      default: {
        return accountService.getAccountsToSyncPastTransactions();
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
