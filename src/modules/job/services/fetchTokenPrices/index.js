/* eslint-disable no-return-await */
const { define } = require('src/containerHelper');
// const { groupBy } = require('ramda');

// const groupByNetworkType = groupBy((token) => token.networkType);
const EXPIRY_IN_MILLIS = 10 * 60 * 1000; // 10 minutes

module.exports = define('syncTokenPricesJob', ({ cache, networkTokenService, constants, logger, evmSyncTokenPrices }) => {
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
    const tokens = await networkTokenService.findAll();
    // const networkTypeTokensMap = groupByNetworkType(tokens);
    // const promises = Object.keys(networkTypeTokensMap)
    //   .map((source) => getNetworkTypeTokenPrices(source, networkTypeTokensMap[source]))
    //   .flat();
    // const responses = await Promise.all(promises);
    // const prices = responses.flat();
    const responses = await getNetworkTypeTokenPrices('evm', tokens);
    const prices = responses;
    // replace this with hashmap
    await cache.set(constants.cacheKeys.tokenPrices(), JSON.stringify(prices), EXPIRY_IN_MILLIS);
    logger.info(`Token price synced successfully in redis`);
    return prices;
  };

  return {
    init,
  };
});
