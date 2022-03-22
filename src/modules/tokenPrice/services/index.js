const { define } = require('src/containerHelper');

module.exports = define('tokenPricesService', ({ cache, constants, syncTokenPricesJob }) => {
  const getPricesByNetworkIdTokenAddress = async ({ networkId, tokenAddress }) => {
    const result = await cache.get(constants.cacheKeys.tokenPrices());
    if (result) {
      return result?.[networkId]?.[tokenAddress];
    }
    // fetch the prices synchronously
    return syncTokenPricesJob.init();
  };

  const getPrices = async () => {
    const result = await cache.get(constants.cacheKeys.tokenPrices());
    if (result) {
      return JSON.parse(result);
    }
    // fetch the prices synchronously
    return syncTokenPricesJob.init();
  };

  return {
    getPrices,
    getPricesByNetworkIdTokenAddress,
  };
});
