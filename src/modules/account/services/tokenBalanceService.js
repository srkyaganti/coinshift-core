const { define } = require('src/containerHelper');
const { omit } = require('ramda');

module.exports = define(
  'tokenBalanceService',
  ({ getAccountBalancesMultiCall, networkTokenService, logger, accountService, eventService, constants: { events } }) => {
    const getAccountBalances = async (data) => {
      const { accounts, networkType, networkId } = data;
      const tokens = await networkTokenService.findAllByFilters({ networkType, networkId, isActive: true });
      const accountBalances = [];
      const allTokenInfo = await getAccountBalancesMultiCall.getAccountBalances(accounts, tokens);
      for (const [accountAddress, accountNetworkTokens] of Object.entries(allTokenInfo)) {
        const accountInfo = await accountService.findAccountByAccountAddressAndNetworkId(accountAddress, networkId);
        if (!accountInfo) {
          logger.error(`Account not found for ${accountAddress}`);
          continue;
        }
        const accountBalanceInfo = { accountAddress: accountInfo.accountAddress, accountId: accountInfo?.id, balances: [] };
        // eslint-disable-next-line no-shadow
        for (const [networkId, networkToken] of Object.entries(accountNetworkTokens)) {
          const networkBalancesPromises = [];
          for (const [tokenAddress, balance] of Object.entries(networkToken)) {
            if (balance > 0) {
              logger.info(`Push balances to queue for account ${accountAddress} having networkId ${networkId} and tokenAddress ${tokenAddress}`);
              networkBalancesPromises.push(networkTokenService.setOrGetCacheByNetworkIdTokenAddress(networkId, tokenAddress));
            }
          }
          if (networkBalancesPromises.length) {
            const resolvedPromises = await Promise.allSettled(networkBalancesPromises);
            accountBalanceInfo.balances = resolvedPromises
              .filter((networkBalances) => networkBalances.status === 'fulfilled')
              .map((networkBalances) => {
                const sanitizedBalance = omit(['networkType', 'source'], networkBalances.value);
                if (sanitizedBalance.networkId === networkId && networkToken[sanitizedBalance.address]) {
                  sanitizedBalance.balance = networkToken[sanitizedBalance.address];
                }
                return sanitizedBalance;
              });
            accountBalanceInfo.balances && (await eventService.publishAppEvent(events.UPDATE_ACCOUNT_BALANCE, accountBalanceInfo));
          }
        }
        accountBalances.push(accountBalanceInfo);
      }
      return accountBalances;
    };

    const getAccountBalancesEventHandler = async ({ data }) => {
      logger.info(`executing capturing account token balance for data ${JSON.stringify(data)}`);
      await getAccountBalances(data);
    };

    return {
      getAccountBalances,
      getAccountBalancesEventHandler: eventService.subscribeToAppEvent([events.PULL_ACCOUNT_TOKEN_BALANCE], getAccountBalancesEventHandler),
    };
  }
);
