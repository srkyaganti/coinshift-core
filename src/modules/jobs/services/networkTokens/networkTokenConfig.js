const { define } = require('src/containerHelper');

module.exports = define(
  'networkTokenJobAuxDef',
  ({ coingeckoJobAuxService }) => ({
    globalConfig: {
      BULK_INSERT_BATCH_SIZE: 100,
    },
    auxConfig: [
      {
        jobAuxName: 'coingeckoJobAux',
        fn: (constants) => {
          coingeckoJobAuxService.syncCoins(constants);
        },
        config: {
          TOKEN_DECIMAL_ABI_BATCH_SIZE: 100,
          SYMBOL_RETRY_API_BATCH_SIZE: 100,
          SOURCE: 'COIN_GECKO',
          NETWORK_TYPE: 'evm',
        },
        isActive: true,
      },
    ],
  })
);
