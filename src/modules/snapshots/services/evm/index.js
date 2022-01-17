const { define } = require('src/containerHelper');

module.exports = define(
  'evmSnapShotService',
  ({
    tokenBalanceService,
    tokenPricesService,
    networkTokenService,
    logger,
    bigNumber,
  }) => {
    const _transformer = async ({ tokenBalances, tokenPrices, tokenDef }) => {
      const wallet = {};
      for (const [account, networkObj] of Object.entries(tokenBalances)) {
        for (const [networkId, tokens] of Object.entries(networkObj)) {
          for (const [token, balance] of Object.entries(tokens)) {
            const {
              symbol,
              decimal,
              address: tokenAddress,
              id,
            } = tokenDef[`${networkId}_${token}`];
            const fiatValue = bigNumber.multiply(
              tokenPrices[`${id}`] || 0,
              balance
            );
            logger.info(
              `Balance ${balance} && tokenPrice ${tokenPrices[id]} && sourceId ${id} && fiatValue ${fiatValue} & symbol ${symbol} & token ${tokenAddress}`
            );
            wallet[id] = {
              symbol,
              address: tokenAddress,
              tokenPrices: tokenPrices[id],
              decimal,
              balance,
              fiatValue,
            };
          }
        }
      }
      return wallet;
    };

    const getPointInTimeSnapshot = async ({ address, networkType }) => {
      const tokenDef = await networkTokenService.findAllByNetworkType(
        networkType
      );
      const tokenPrices = await tokenPricesService.getPrices();
      const tokenBalances = await tokenBalanceService.getAccountBalances({
        accounts: address,
        networkType,
      });
      const result = await _transformer({
        tokenBalances,
        tokenPrices: tokenPrices[0],
        tokenDef,
      });
      return result;
    };

    return {
      getPointInTimeSnapshot,
    };
  }
);
