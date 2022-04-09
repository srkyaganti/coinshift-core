const { define } = require('src/containerHelper');

module.exports = define(
  'tokenPricesService',
  ({ cache, logger, constants, networkTokenService, syncTokenPricesJob, coinGeckoEvmSyncTokenPrices, nativeTokenUtilService }) => {
    const getPricesByNetworkIdTokenAddress = async ({ networkId, tokenAddress }) => {
      let result = await cache.get(constants.cacheKeys.tokenPrices());
      result = JSON.parse(result);
      let currentPrice = result?.[networkId]?.[tokenAddress]?.currentPrice;
      logger.info(`Fiat Price for ${tokenAddress} having networkId ${networkId} is ${currentPrice}`);
      if (!currentPrice) {
        // make it api agnostic
        let tokenInfo;
        if (tokenAddress === constants.ZERO_ADDRESS) {
          tokenInfo = nativeTokenUtilService.getNativeTokenInfo(networkId);
        } else {
          tokenInfo = await networkTokenService.setOrGetCacheByNetworkIdTokenAddress(networkId, tokenAddress);
        }
        if (tokenInfo) {
          const tokenPriceMap = await coinGeckoEvmSyncTokenPrices.getTokenPrices([tokenInfo]);
          currentPrice = tokenPriceMap?.[networkId]?.[tokenAddress]?.currentPrice;
        }
        // TODO : vikram store in cache, use hashmap
        // result = { ...result, tokenPriceMap };
        // await cache.set(constants.cacheKeys.tokenPrices(), JSON.stringify(result), CACHE_EXPIRY.TOKEN_PRICE);
      }
      return currentPrice ?? 0;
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
  }
);
