const { define } = require('src/containerHelper');

module.exports = define(
  'tokenPricesService',
  ({ cache, constants, syncTokenPricesJob }) => {
    const getPrices = async () => {
      const result = await cache.get(constants.cacheKeys.tokenPrices());
      if (result) {
        return result;
      }
      // fetch the prices synchronously
      return syncTokenPricesJob.init();
    };

    return {
      getPrices,
    };
  }
);
