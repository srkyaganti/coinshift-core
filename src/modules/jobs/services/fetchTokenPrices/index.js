const { define } = require('src/containerHelper');
const { groupBy } = require('ramda');

const groupByNetworkType = groupBy((token) => token.networkType);
const EXPIRY_IN_MILLIS = 30 * 1000; // 30 seconds

module.exports = define(
  'syncTokenPricesJob',
  ({
    cache,
    networkTokenService,
    CustomError,
    constants,
    evmSyncTokenPrices,
  }) => {
    const getNetworkTypeTokenPrices = (networkType, tokens) => {
      switch (networkType) {
        case 'evm':
          return evmSyncTokenPrices.getTokenPrices(tokens);
        default:
          throw new CustomError(
            constants.INVALID_REQUEST.code,
            constants.INVALID_REQUEST.status,
            `${networkType} is not supported for syncTokenPricesJob `
          );
      }
    };

    const init = async () => {
      const tokens = await networkTokenService.findAll();
      const networkTypeTokensMap = groupByNetworkType(tokens);
      const promises = Object.keys(networkTypeTokensMap)
        .map((source) =>
          getNetworkTypeTokenPrices(source, networkTypeTokensMap[source])
        )
        .flat();
      const responses = await Promise.all(promises);
      const prices = responses.flat();
      await cache.set(
        constants.cacheKeys.tokenPrices(),
        JSON.stringify(prices),
        EXPIRY_IN_MILLIS
      );

      return prices;
    };

    return {
      init,
    };
  }
);
