const { define } = require('src/containerHelper');

module.exports = define(
  'syncTokenPricesJob',
  ({
    cache,
    networkTokenService,
    constants: { cacheKeys, CACHE_EXPIRY },
    logger,
    evmSyncTokenPrices,
    config: {
      networkTokens: {
        coinGecko: { networkNameToIdMapping },
      },
    },
    networkTokenRepository,
  }) => {
    const getNetworkTypeTokenPrices = async (networkType, tokens) => {
      switch (networkType) {
        case 'evm':
          return evmSyncTokenPrices.getTokenPrices(tokens);
        default:
          logger.error(`${networkType} is not supported for syncTokenPricesJob`);
          return {};
      }
    };

    const init = async () => {
      const promises = [];

      for (const chainId of Object.values(networkNameToIdMapping)) {
        const tokens = await networkTokenRepository.findAllBy(
          ['id', 'isActive', 'symbol', 'name', 'networkType', 'decimal', 'networkId', 'source', 'sourceId', 'networkType', 'address', 'logoUrl'],
          { networkId: chainId, isActive: 1 }
        );
        const prices = await getNetworkTypeTokenPrices('evm', tokens);
        for (const [networkId, tokenBalances] of Object.entries(prices)) {
          for (const [tokenAddress, currentPrice] of Object.entries(tokenBalances)) {
            if (currentPrice?.currentPrice !== null) {
              promises.push(cache.hset(cacheKeys.tokenPrices(networkId), tokenAddress, JSON.stringify(currentPrice), CACHE_EXPIRY.TOKEN_PRICE));
            }
          }
        }
      }
      try {
        await Promise.all(promises);
        logger.info(
          `All token prices are synced successfully in redis for networks ${JSON.stringify(Object.values(networkNameToIdMapping).join(','))}`
        );
      } catch (error) {
        logger.error(`Error while syncing tokens in coinshift`, error);
      }
    };

    return {
      init,
    };
  }
);
