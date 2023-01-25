const { define } = require('src/containerHelper');

module.exports = define('transactionJob', ({ lock, accountService, transactionHistoryService, constants: { TRANSACTION } }) => {
  const _getAccounts = async ({ type, offset, limit }) => {
    switch (type) {
      case TRANSACTION.ORIGIN.SUPERFLUID: {
        return accountService.getAccountsToSyncActiveSuperfluidTransactions({ offset, limit });
      }
      default: {
        return accountService.getAccountsToSyncPastTransactions({ offset, limit });
      }
    }
  };

  const pullPastTransactions = async (type) => {
    let offset = 0;
    const limit = 100;
    let accounts = await _getAccounts({ type, offset, limit });
    let lastCount = accounts.length;
    while (lastCount > 0) {
      for (let account of accounts) {
        const redisLock = await lock.constructRedisLock();
        account = account.get({ plain: true });
        const { accountAddress, networkId } = account;
        try {
          await lock.lockResource(redisLock, `${accountAddress}_${networkId}_${type}`, 1000 * 60 * 5);
          await transactionHistoryService.pullTransactionHistoryBySafeAddress({ accountAddress, networkId, type });
          // eslint-disable-next-line no-empty
        } catch (error) {}
      }
      offset += limit;
      accounts = await _getAccounts({ type, offset, limit });
      lastCount = accounts.length;
      if (lastCount === 0) {
        break;
      }
    }
  };

  return { pullPastTransactions };
});
