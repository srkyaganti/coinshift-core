const { define } = require('src/containerHelper');

module.exports = define('tokenPricesService', ({ cache, constants, syncTokenPricesJob }) => {
  const getPricesByNetworkIdTokenAddress = async ({ networkId, tokenAddress }) => {
    let result = await cache.get(constants.cacheKeys.tokenPrices());
    result = JSON.parse(result);
    console.log(result?.[networkId]?.[tokenAddress]?.currentPrice);
    return result?.[networkId]?.[tokenAddress]?.currentPrice ?? 0;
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
