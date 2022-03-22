/* eslint-disable no-return-await */
const { define } = require('src/containerHelper');
const { groupBy } = require('ramda');

const groupBySource = groupBy((token) => token.source);

module.exports = define('evmSyncTokenPrices', ({ CustomError, constants, coinGeckoEvmSyncTokenPrices, logger }) => {
  const getSourceTokenPrices = async (source, tokens) => {
    try {
      switch (source) {
        case 'COIN_GECKO':
          // eslint-disable-next-line no-case-declarations
          const results = await coinGeckoEvmSyncTokenPrices.getTokenPrices(tokens);
          return results;
        default:
          throw new CustomError(
            constants.INVALID_REQUEST.code,
            constants.INVALID_REQUEST.status,
            `${source} source is not supported for evmSyncTokenPricesJob`
          );
      }
    } catch (error) {
      logger.error(`Error while calling evmSyncTokenPrices`, error);
      return [];
    }
  };

  const getTokenPrices = async (tokens) => {
    const sourceTokensMap = groupBySource(tokens);
    // const tokensInfo = await Promise.all(Object.keys(sourceTokensMap).map((source) => getSourceTokenPrices(source, sourceTokensMap[source])));
    const tokensInfo = await getSourceTokenPrices('COIN_GECKO', sourceTokensMap.COIN_GECKO);
    return tokensInfo;
  };

  return {
    getTokenPrices,
  };
});
