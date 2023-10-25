const { define } = require('src/containerHelper');

module.exports = define('coingeckoJobAuxService', ({ utils, networkTokenService, coinGeckoApiIntegrationService }) => {
  const syncMostUsedCoins = async () => {
    const SOURCE = 'COIN_GECKO';
    const promises = [];
    const TOTAL_BATCH = 4;
    const tokenPromises = [];
    for (let batch = 1; batch <= TOTAL_BATCH; batch++) {
      tokenPromises.push(coinGeckoApiIntegrationService.getMostUsedCoins({ page: batch }));
    }
    const tokenResolvedPromises = await Promise.allSettled(tokenPromises);
    const tokenSourceIds = [];
    tokenResolvedPromises
      .filter((tokenResolvedPromise) => tokenResolvedPromise.status === 'fulfilled')
      .forEach(
        ({ value: tokenResolvedPromise }) =>
          tokenResolvedPromise &&
          tokenResolvedPromise.forEach((token) => {
            tokenSourceIds.push(token.id);
          })
      );
    const filteredTokens = [];
    const allTokens = await networkTokenService.findAllByFilters({ sourceId: tokenSourceIds, source: SOURCE });
    for (const allToken of allTokens) {
      const tokenPlainObj = allToken.get({ plain: true });
      if (tokenPlainObj.networkType) {
        // Lalit told to do this hack
        if (!['RGT', 'POSI', 'UBSN'].includes(tokenPlainObj.symbol)) {
          tokenPlainObj.isActive = true;
          promises.push(networkTokenService.cacheToken(tokenPlainObj));
          filteredTokens.push(tokenPlainObj);
        }
      }
    }
    const allTokensInChunks = utils.chunk(filteredTokens, 20);
    for (const allTokensItems of allTokensInChunks) {
      await networkTokenService.activateNetworkTokens(allTokensItems);
    }
    await Promise.all(promises);
  };

  return { syncMostUsedCoins };
});
