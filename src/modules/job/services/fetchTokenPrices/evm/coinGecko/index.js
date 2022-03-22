const { define } = require('src/containerHelper');

module.exports = define('coinGeckoEvmSyncTokenPrices', ({ coinGeckoApiIntegrationService, logger }) => {
  const getTokenPrices = async (tokens) => {
    try {
      const responses = await coinGeckoApiIntegrationService.getAllCoinPrices();
      const sourceIdTokenIdMapping = {};
      tokens.forEach(({ address, sourceId, networkId }) => {
        sourceIdTokenIdMapping[sourceId] = { address, networkId };
      });

      const tokenIdPriceMapping = {};
      responses.forEach(({ id, current_price: currentPrice }) => {
        const { address: tokenAddress, networkId } = sourceIdTokenIdMapping[id] ?? {};
        if (networkId) {
          if (!tokenIdPriceMapping[networkId]) {
            tokenIdPriceMapping[networkId] = {
              [tokenAddress]: { currentPrice },
            };
          } else {
            tokenIdPriceMapping[networkId][tokenAddress] = { currentPrice };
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
