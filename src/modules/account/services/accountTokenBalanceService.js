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

  const getAccountsTokenBalances = async (accountIds) => {
    logger.info(`Getting all token balances for account ids ${JSON.stringify(accountIds)}`);
    const tokensInfo = await accountTokenRepository.findAccountTokenInfoByAccountId(accountIds);
    const accountBalancesMap = new Map();
    for (const tokenInfo of tokensInfo) {
      const tokenDetail = {
        address: tokenInfo?.network_token?.address,
        symbol: tokenInfo?.network_token?.symbol,
        logoUrl: tokenInfo?.network_token?.logoUrl,
        name: tokenInfo?.network_token?.name,
        balance: tokenInfo?.balance,
      };
      if (accountBalancesMap.has(tokenInfo.accountId)) {
        accountBalancesMap.get(tokenInfo.accountId).balances.push(tokenDetail);
      } else {
        accountBalancesMap.set(tokenInfo.accountId, {
          balances: [tokenDetail],
        });
      }
    }
    return accountBalancesMap;
  };

  return {
    createAccountTokenEventHandler: eventService.subscribeToAppEvent([events.CAPTURE_ACCOUNT_BALANCE], createAccountTokenEventHandler),
    getAccountsTokenBalances,
  };
});
