const { define } = require('src/containerHelper');

module.exports = define('accountJob', ({ logger, accountTokenBalanceService, accountService, eventService, constants: { events } }) => {
  const fetchAccountAddress = async () => {
    const ghostRecords = await accountService.getGhostRecords();
    for (let ghostRow of ghostRecords) {
      ghostRow = ghostRow.get({ plain: true });
      logger.info(`Getting account address for entityId ${ghostRow.id}`);
      const body = { entityType: 'ACCOUNT', entityId: ghostRow.id, transactionHash: ghostRow.transactionHash, callData: ghostRow.callData };
      await eventService.publishAppEvent(events.CAPTURE_ACCOUNT_ADDRESS, body);
    }
  };

  const syncAccountTokenBalance = async () => {
    await accountTokenBalanceService.getStreamAccounts({ startCursor: 0, limit: 10 });
  };

  return { fetchAccountAddress, syncAccountTokenBalance };
});
