const { define } = require('src/containerHelper');

module.exports = define(
  'transactionJob',
  ({ lock, logger, accountService, transactionHistoryService, transactionService, eventService, constants: { events, TRANSACTION } }) => {
    const updateStaleTransactions = async () => {
      const submittedTransactions = await transactionService.getSubmittedTransactions();
      for (let submittedTransaction of submittedTransactions) {
        submittedTransaction = submittedTransaction.get({ plain: true });
        logger.info(`Getting transaction status for transactionId ${submittedTransaction.id}`);
        for (const transactionHashLog of submittedTransaction.transaction_hash_logs) {
          const body = {
            transactionId: submittedTransaction.id,
            transactionHash: transactionHashLog.transactionHash,
            networkId: submittedTransaction.account.networkId,
          };
          await eventService.publishAppEvent(events.CAPTURE_TRANSACTION_HASH, body);
        }
      }
    };

    const _getAccounts = async ({ type, offset, limit }) => {
      switch (type) {
        case TRANSACTION.ORIGIN.SUPERFLUID: {
          const accounts = await accountService.getAccountsToSyncActiveSuperfluidTransactions({ offset, limit });
          return accounts;
        }
        default: {
          const accounts = await accountService.getAccountsToSyncPastTransactions({ offset, limit });
          return accounts;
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

    return { updateStaleTransactions, pullPastTransactions };
  }
);
