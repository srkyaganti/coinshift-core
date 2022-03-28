const { define } = require('src/containerHelper');

module.exports = define('transactionJob', ({ logger, transactionService, eventService, constants: { events } }) => {
  const updateStaleTransactions = async () => {
    const submittedTransactions = await transactionService.getSubmittedTransactions();
    for (let submittedTransaction of submittedTransactions) {
      submittedTransaction = submittedTransaction.get({ plain: true });
      logger.info(`Getting transaction status for transactionId ${submittedTransaction.id}`);
      const body = {
        transactionId: submittedTransaction.id,
        transactionHash: submittedTransaction.transactionHash,
        networkId: submittedTransaction.account.networkId,
      };
      await eventService.publishAppEvent(events.CAPTURE_TRANSACTION_HASH, body);
    }
  };

  return { updateStaleTransactions };
});
