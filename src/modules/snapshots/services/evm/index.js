const { define } = require('src/containerHelper');

module.exports = define(
  'evmSnapShotService',
  ({
    tokenBalanceService,
    tokenPricesService,
    networkTokenService,
    web3,
    logger,
  }) => {
    const _transformer = async ({ tokenBalances, tokenPrices, tokenDef }) => {
      const { BN } = web3.web3.utils;
      const wallet = {};
      for (const [account, networkObj] of Object.entries(tokenBalances)) {
        for (const [networkId, tokens] of Object.entries(networkObj)) {
          for (const [token, balance] of Object.entries(tokens)) {
            const symbol = tokenDef[`${networkId}_${token}`]?.symbol;
            const tokenAddress = tokenDef[`${networkId}_${token}`]?.address;
            const id = tokenDef[`${networkId}_${token}`]?.id;
            const fiatValue = new BN(balance)
              .mul(new BN((tokenPrices[`${id}`] || 0).toString()))
              .toString();
            logger.info(
              `Balance ${balance} && tokenPrice ${tokenPrices[id]} && sourceId ${id} && fiatValue ${fiatValue} & symbol ${symbol} & token ${tokenAddress}`
            );
            wallet[tokenAddress] = {
              symbol,
              balance,
              fiatValue,
            };
          }
        }
      }
      return { wallet };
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
