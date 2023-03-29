const { define } = require('src/containerHelper');

module.exports = define('networkTokenJobAuxDef', ({ coingeckoJobAuxService }) => ({
  globalConfig: {
    BULK_INSERT_BATCH_SIZE: 20,
  },
  auxConfig: [
    {
      jobAuxName: 'COIN_GECKO_JOB_AUX',
      fn: async (constants) => coingeckoJobAuxService.syncCoins(constants),
      config: {
        SYMBOL_RETRY_API_BATCH_SIZE: 100,
        SOURCE: 'COIN_GECKO',
        NETWORK_TYPE: 'evm',
      },
      isActive: true,
    },
  ],
}));
