const { define } = require('src/containerHelper');

module.exports = define(
  'coinGeckoEvmSyncTokenPrices',
  ({ CustomError, constants, coinGeckoApiIntegrationService }) => {
    const getTokenPrices = async (tokens) => {
      const responses = await coinGeckoApiIntegrationService.getAllCoinPrices();

      if (responses.some((response) => response.status !== 200)) {
        throw new CustomError(
          constants.RUNTIME_ERROR.code,
          constants.RUNTIME_ERROR.status,
          'failed to get network prices'
        );
      }

      const sourceIdTokenIdMapping = {};
      tokens.forEach(({ id, sourceId }) => {
        sourceIdTokenIdMapping[sourceId] = id;
      });

      const tokenIdPriceMapping = {};
      responses
        .map(({ data }) => data)
        .flat()
        .forEach(({ id, current_price: currentPrice }) => {
          const tokenId = sourceIdTokenIdMapping[id];
          tokenId && (tokenIdPriceMapping[tokenId] = currentPrice);
        });
      return tokenIdPriceMapping;
    };

    return {
      getTokenPrices,
    };
  }
);
