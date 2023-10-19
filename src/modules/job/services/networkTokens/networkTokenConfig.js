const { define } = require('src/containerHelper');

module.exports = define('networkTokenJobAuxDef', () => ({
  globalConfig: {
    BULK_INSERT_BATCH_SIZE: 20,
  },
  auxConfig: [
    {
      jobAuxName: 'COIN_GECKO_JOB_AUX',
      config: {
        SYMBOL_RETRY_API_BATCH_SIZE: 100,
        SOURCE: 'COIN_GECKO',
        NETWORK_TYPE: 'evm',
      },
      isActive: true,
    },
  ],
}));
