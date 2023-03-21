const { define } = require('src/containerHelper');

module.exports = define('tokenPricesService', ({ cache, constants: { cacheKeys } }) => {
  const getPricesByNetworkIdTokenAddress = async ({ networkId, tokenAddress }) => {
    if (!(await cache.hexist(cacheKeys.tokenPrices(networkId), tokenAddress))) {
      return 0;
    }
    const result = JSON.parse(await cache.hget(cacheKeys.tokenPrices(networkId), tokenAddress));
    return result?.currentPrice ?? 0;
  };

  const bulkPromisesByNetworkIdTokenAddress = async ({ networkId, tokenAddress }) => {
    if (!(await cache.hexist(cacheKeys.tokenPrices(networkId), tokenAddress))) {
      return { networkId, tokenAddress, currentPrice: 0 };
    }
    const result = JSON.parse(await cache.hget(cacheKeys.tokenPrices(networkId), tokenAddress));
    return { networkId, tokenAddress, currentPrice: result?.currentPrice ?? 0 };
  };

  return {
    bulkPromisesByNetworkIdTokenAddress,
    getPricesByNetworkIdTokenAddress,
  };
});
