const { define } = require('src/containerHelper');
const _ = require('lodash');

module.exports = define(
  'syncTokenPricesJob',
  ({
    organizationNetworkTokenRepository,
    cache,
    nativeTokenUtilService,
    constants: { cacheKeys, CACHE_EXPIRY },
    logger,
    networkTokenRepository,
    coinGeckoApiIntegrationService,
  }) => {
    const init = async () => {
      try {
        const promises = [];

        const tokens = await networkTokenRepository.findAllBy(['networkId', 'address', 'priceSourceId'], { isActive: 1, priceSource: 'COIN_GECKO' });
        const orgNetworkTokenIds = _.uniq(
          (await organizationNetworkTokenRepository.findAllBy(['networkTokenId'], { isActive: 1 })).map((e) => e.get({ plain: true }).networkTokenId)
        );
        const tokensFromOrg = await networkTokenRepository.findAllBy(['networkId', 'address', 'priceSourceId'], {
          id: orgNetworkTokenIds,
          isActive: 0,
          priceSource: 'COIN_GECKO',
        });
        tokens.push(...tokensFromOrg);

        // Add native tokens
        Object.values(nativeTokenUtilService.nativeTokenInfo).forEach(({ networkId, address, priceSourceId }) => {
          tokens.push({ networkId, address, priceSourceId });
        });

        const priceSourceIdTokens = _.groupBy(tokens, 'priceSourceId');
        const priceSourceIds = Object.keys(priceSourceIdTokens);

        const prices = await coinGeckoApiIntegrationService.getAllCoinPrices(priceSourceIds);

        prices.forEach(({ id: sourceId, price: currentPrice }) => {
          (priceSourceIdTokens[sourceId] ?? []).forEach(({ networkId, address }) => {
            promises.push(cache.hset(cacheKeys.tokenPrices(networkId), address, JSON.stringify({ currentPrice }), CACHE_EXPIRY.TOKEN_PRICE));
          });
        });

        await Promise.all(promises);
      } catch (error) {
        logger.error(`Error while syncing tokens in coinshift`, error);
      }
    };

    return {
      init,
    };
  }
);
