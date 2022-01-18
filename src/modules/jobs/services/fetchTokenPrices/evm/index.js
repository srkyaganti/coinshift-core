/* eslint-disable no-return-await */
const { define } = require('src/containerHelper');
const { groupBy } = require('ramda');

const groupBySource = groupBy((token) => token.source);

module.exports = define(
  'evmSyncTokenPrices',
  ({ CustomError, constants, coinGeckoEvmSyncTokenPrices, logger }) => {
    const getSourceTokenPrices = async (source, tokens) => {
      try {
        switch (source) {
          case 'COIN_GECKO':
            return await coinGeckoEvmSyncTokenPrices.getTokenPrices(tokens);
          default:
            throw new CustomError(
              constants.INVALID_REQUEST.code,
              constants.INVALID_REQUEST.status,
              `${source} source is not supported for evmSyncTokenPricesJob`
            );
        }
      } catch (error) {
        logger.error(`Error while calling evmSyncTokenPrices`, error);
      }
    };

    const getTokenPrices = async (tokens) => {
      const sourceTokensMap = groupBySource(tokens);
      return Object.keys(sourceTokensMap).map(
        async (source) =>
          await getSourceTokenPrices(source, sourceTokensMap[source])
      );
    };

    return {
      getTokenPrices,
    };
  }
);
