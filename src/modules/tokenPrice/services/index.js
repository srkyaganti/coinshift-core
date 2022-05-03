const { define } = require('src/containerHelper');

module.exports = define(
  'tokenPricesService',
  ({
    cache,
    logger,
    syncTokenPricesJob,
    constants: { cacheKeys, ZERO_ADDRESS, CACHE_EXPIRY },
    networkTokenService,
    coinGeckoEvmSyncTokenPrices,
    nativeTokenUtilService,
    web3,
  }) => {
    const getPricesByNetworkIdTokenAddress = async ({ networkId, tokenAddress }) => {
      let currentPrice = 0;
      tokenAddress = web3.toCheckSum(tokenAddress);
      let result = await cache.hexist(cacheKeys.tokenPrices(networkId), tokenAddress);
      console.log(result);
      let tokenInfo;
      if (!result) {
        if (tokenAddress === ZERO_ADDRESS) {
          tokenInfo = nativeTokenUtilService.getNativeTokenInfo(networkId);
          tokenAddress = web3.toCheckSum(tokenInfo.nativeTokenPriceTokenAddress);
          networkId = tokenInfo.nativeTokenPriceNetworkId;
        } else {
          tokenInfo = await networkTokenService.setOrGetCacheByNetworkIdTokenAddress(networkId, tokenAddress);
        }
        if (tokenInfo) {
          const tokenPriceMap = await coinGeckoEvmSyncTokenPrices.getTokenPrices([tokenInfo]);
          currentPrice = tokenPriceMap?.[networkId]?.[tokenAddress]?.currentPrice;
        }
        if (currentPrice) {
          await cache.hset(cacheKeys.tokenPrices(networkId), tokenAddress, JSON.stringify({ currentPrice }), CACHE_EXPIRY.TOKEN_PRICE);
        } else {
          result = await cache.hget(cacheKeys.tokenPrices(networkId), tokenAddress);
          result = JSON.parse(result);
          currentPrice = result?.currentPrice;
        }
        logger.info(
          `Getting Fiat Price from api ${tokenAddress} having networkId ${networkId} and tokenAddress :: ${tokenAddress} is ${currentPrice}`
        );
      } else {
        if (tokenAddress === ZERO_ADDRESS) {
          tokenInfo = nativeTokenUtilService.getNativeTokenInfo(networkId);
          tokenAddress = web3.toCheckSum(tokenInfo.nativeTokenPriceTokenAddress);
          networkId = tokenInfo.nativeTokenPriceNetworkId;
        } else {
          tokenInfo = await networkTokenService.setOrGetCacheByNetworkIdTokenAddress(networkId, tokenAddress);
          tokenAddress = tokenInfo.address;
        }
        result = await cache.hget(cacheKeys.tokenPrices(networkId), tokenAddress);
        result = JSON.parse(result);
        currentPrice = result?.currentPrice;
        logger.info(
          `Getting Fiat Price from cache ${tokenAddress} having networkId ${networkId} and tokenAddress :: ${tokenAddress} is ${currentPrice}`
        );
      }
      return currentPrice ?? 0;
    };

    getPricesByNetworkIdTokenAddress({ networkId: 137, tokenAddress: '0x0000000000000000000000000000000000000000' });

    const bulkPromisesByNetworkIdTokenAddress = async ({ networkId, tokenAddress }) => {
      let currentPrice = 0;
      let result = await cache.hexist(cacheKeys.tokenPrices(networkId), tokenAddress);
      if (!result) {
        let tokenInfo;
        if (tokenAddress === ZERO_ADDRESS) {
          tokenInfo = nativeTokenUtilService.getNativeTokenInfo(networkId);
        } else {
          tokenInfo = await networkTokenService.setOrGetCacheByNetworkIdTokenAddress(networkId, tokenAddress);
        }
        if (tokenInfo) {
          const tokenPriceMap = await coinGeckoEvmSyncTokenPrices.getTokenPrices([tokenInfo]);
          currentPrice = tokenPriceMap?.[networkId]?.[tokenAddress]?.currentPrice;
        }
        await cache.hset(cacheKeys.tokenPrices(networkId), tokenAddress, JSON.stringify({ currentPrice }), CACHE_EXPIRY.TOKEN_PRICE);
        logger.info(`Getting Fiat Price from api ${tokenAddress} having networkId ${networkId} is ${currentPrice}`);
      } else {
        result = await cache.hget(cacheKeys.tokenPrices(networkId), tokenAddress);
        result = JSON.parse(result);
        currentPrice = result?.currentPrice;
        logger.info(`Getting Fiat Price from cache ${tokenAddress} having networkId ${networkId} is ${currentPrice}`);
      }
      return { networkId, tokenAddress, currentPrice: currentPrice ?? 0 };
    };

    // parse string result as json
    const getPricesByNetworkId = async ({ networkId }) => {
      let result = await cache.exist(cacheKeys.tokenPrices(networkId));
      if (result) {
        result = await cache.hgetAll(cacheKeys.tokenPrices(networkId));
        return result;
      }
      const prices = syncTokenPricesJob.init();
      return prices?.networkId;
    };

    return {
      bulkPromisesByNetworkIdTokenAddress,
      getPricesByNetworkId,
      getPricesByNetworkIdTokenAddress,
    };
  }
);
