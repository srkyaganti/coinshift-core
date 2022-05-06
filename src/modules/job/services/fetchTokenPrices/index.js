/* eslint-disable no-return-await */
const { define } = require('src/containerHelper');
// const { groupBy } = require('ramda');

// const groupByNetworkType = groupBy((token) => token.networkType);
const EXPIRY_IN_MILLIS = 24 * 60 * 60 * 1000; // 1 day

module.exports = define(
  'syncTokenPricesJob',
  ({ cache, networkTokenService, constants: { cacheKeys, CACHE_EXPIRY }, logger, evmSyncTokenPrices }) => {
    const getNetworkTypeTokenPrices = async (networkType, tokens) => {
      switch (networkType) {
        case 'evm':
          return await evmSyncTokenPrices.getTokenPrices(tokens);
        default:
          logger.error(`${networkType} is not supported for syncTokenPricesJob`);
          return {};
      }
    };

    const init = async () => {
      // TODO: get network id list from database and loop it
      const tokens = await networkTokenService.findAll();
      const responses = await getNetworkTypeTokenPrices('evm', tokens);
      const prices = responses;
      const promises = [];
      for (const [networkId, tokenBalances] of Object.entries(prices)) {
        for (const [tokenAddress, currentPrice] of Object.entries(tokenBalances)) {
          if (currentPrice !== null) {
            promises.push(cache.hset(cacheKeys.tokenPrices(networkId), tokenAddress, JSON.stringify(currentPrice), CACHE_EXPIRY.TOKEN_PRICE));
          }
        }
      }
      await Promise.all(promises);
      logger.info(`Token price synced successfully in redis`);
      return prices;
    };

    return {
      init,
    };
  }
);
