const { define } = require('src/containerHelper');

module.exports = define(
  'accountTokenBalanceService',
  ({ logger, accountTokenRepository, networkTokenService, accountService, eventService, constants: { events } }) => {
    const createAccountTokenEventHandler = async ({ data }) => {
      try {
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
      } catch (error) {
        logger.error(`Error while updating balance`, error);
      }
    };

    const getAccountsTokenBalances = async (accountIds) => {
      logger.info(`Getting all token balances for account ids ${JSON.stringify(accountIds)}`);
      const tokensInfo = await accountTokenRepository.findAccountTokenInfoByAccountId(accountIds);
      const accountBalancesMap = new Map();
      for (const tokenInfo of tokensInfo) {
        const tokenDetail = { balance: tokenInfo?.balance, token: tokenInfo?.network_token };
        if (accountBalancesMap.has(tokenInfo.accountId)) {
          accountBalancesMap.get(tokenInfo.accountId).balances.push(tokenDetail);
        } else {
          accountBalancesMap.set(tokenInfo.accountId, { balances: [tokenDetail] });
        }
      }
      return accountBalancesMap;
    };

    const getStreamAccounts = async ({ startCursor, limit }) => {
      const stream = await accountTokenRepository.getStreamData(startCursor, limit);
      // TODO
      const currentCursor = stream.pageInfo.startCursor; // store somewhere and try with this cursor again
      for (const row of stream.edges) {
        const dataValues = row.node.get({ plain: true });
        const { accountId, networkTokenId } = dataValues;
        const { accountAddress } = await accountService.findAccountByAccountId(accountId);
        const networkObj = await networkTokenService.findAllByFilters({ id: networkTokenId });
        const { networkType } = networkObj[0];
        await eventService.publishAppEvent([events.CAPTURE_ACCOUNT_TOKEN_BALANCE], { accounts: [accountAddress], networkType });
      }
    };

    return {
      createAccountTokenEventHandler: eventService.subscribeToAppEvent([events.UPDATE_ACCOUNT_BALANCE], createAccountTokenEventHandler),
      getAccountsTokenBalances,
      getStreamAccounts,
    };
  }
);
