const { define } = require('src/containerHelper');
const { groupBy } = require('ramda');

const groupBySource = groupBy((token) => token.source);

module.exports = define(
  'evmSyncTokenPrices',
  ({ CustomError, constants, coinGeckoEvmSyncTokenPrices }) => {
    const getSourceTokenPrices = (source, tokens) => {
      switch (source) {
        case 'COIN_GECKO':
          return coinGeckoEvmSyncTokenPrices.getTokenPrices(tokens);
        default:
          throw new CustomError(
            constants.INVALID_REQUEST.code,
            constants.INVALID_REQUEST.status,
            `${source} source is not supported for evmSyncTokenPricesJob`
          );
      }
    };

    const getTokenPrices = (tokens) => {
      const sourceTokensMap = groupBySource(tokens);
      return Object.keys(sourceTokensMap).map((source) =>
        getSourceTokenPrices(source, sourceTokensMap[source])
      );
    };

    return {
      getTokenPrices,
    };
  }
);
