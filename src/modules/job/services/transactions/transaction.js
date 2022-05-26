const { define } = require('src/containerHelper');

module.exports = define(
  'transactionJob',
  ({ lock, logger, accountService, transactionHistoryService, transactionService, eventService, constants: { events } }) => {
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

    const pullPastTransactions = async () => {
      let offset = 0;
      const limit = 100;
      let accounts = await accountService.getAccountsToSyncPastTransactions({ offset, limit });
      let lastCount = accounts.length;
      while (lastCount <= limit) {
        for (let account of accounts) {
          const redisLock = await lock.constructRedisLock();
          account = account.get({ plain: true });
          const { accountAddress, networkId } = account;
          try {
            await lock.lockResource(redisLock, `${accountAddress}_${networkId}`, 1000 * 60 * 5).catch((err) => err);
            await transactionHistoryService.pullTransactionHistoryBySafeAddress({ accountAddress, networkId });
            // eslint-disable-next-line no-empty
          } catch (error) {}
        }
        offset += limit;
        accounts = await accountService.getAccountsToSyncPastTransactions({ offset, limit });
        lastCount = accounts.length;
        if (lastCount === 0) {
          break;
        }
      }
    };

    return { updateStaleTransactions, pullPastTransactions };
  }
);
