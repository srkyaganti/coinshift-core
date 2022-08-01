const { define } = require('src/containerHelper');

module.exports = define('coinGeckoEvmSyncTokenPrices', ({ coinGeckoApiIntegrationService, logger }) => {
  const getTokenPrices = async (tokens) => {
    try {
      const sourceIdTokenIdMapping = {};
      tokens &&
        tokens.forEach(({ address, sourceId, networkId }) => {
          // logger.debug(`coinshift sourceId :: ${sourceId} response :: ${JSON.stringify({ address, sourceId, networkId })}`);
          if (!sourceIdTokenIdMapping[sourceId]) {
            sourceIdTokenIdMapping[sourceId] = [{ address, networkId }];
          } else {
            sourceIdTokenIdMapping[sourceId].push({ address, networkId });
          }
        });
      const responses = await coinGeckoApiIntegrationService.getAllCoinPrices(Array.from(Object.keys(sourceIdTokenIdMapping)));
      const tokenIdPriceMapping = {};
      responses.forEach(({ id, current_price: currentPrice }) => {
        // logger.debug(`coingecko sourceId :: ${id} response :: ${JSON.stringify({ id, currentPrice })}`);
        const tokensInfo = sourceIdTokenIdMapping[id] ?? {};
        for (const { address: tokenAddress, networkId } of tokensInfo) {
          if (networkId) {
            if (!tokenIdPriceMapping[networkId]) {
              tokenIdPriceMapping[networkId] = {
                [tokenAddress]: { currentPrice },
              };
            } else {
              tokenIdPriceMapping[networkId][tokenAddress] = { currentPrice };
            }
          }
        }
      });
      return tokenIdPriceMapping;
    } catch (error) {
      logger.error(`Error while getting all prices`, error);
      throw error;
    }
  };

  return {
    getTokenPrices,
  };
});
