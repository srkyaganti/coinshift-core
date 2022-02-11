const { define } = require('src/containerHelper');

module.exports = define('accountTokenBalanceService', ({ logger, accountTokenRepository, eventService, constants: { events } }) => {
  const createAccountTokenEventHandler = async ({ data }) => {
    const { accountId, accountAddress, balances } = data;
    logger.info(`Balance captures successfully for address ${accountAddress}`);
    for (const tokenInfo of balances) {
      const { balance, id: networkTokenId } = tokenInfo;
      const balanceFloatValue = parseFloat(balance);
      const accountTokenInfo = await accountTokenRepository.findBy(['id'], { accountId, networkTokenId });
      if (!!accountTokenInfo) {
        await accountTokenRepository.update({ balanceFloatValue }, { accountId, networkTokenId });
      } else {
        await accountTokenRepository.create({ accountId, networkTokenId, balance: balanceFloatValue });
      }
    }
  };

  return { createAccountTokenEventHandler: eventService.subscribeToAppEvent([events.CAPTURE_ACCOUNT_BALANCE], createAccountTokenEventHandler) };
});
