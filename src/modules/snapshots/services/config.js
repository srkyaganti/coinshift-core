const { define } = require('src/containerHelper');
const Joi = require('@hapi/joi');

module.exports = define('snapshotConfig', ({ evmSnapShotService }) => ({
  config: {
    accounts: {
      // fetch from table fiatCurrent.
      fiatCurrency: 'USD',
      schema: Joi.object().keys({
        symbol: Joi.string().required(),
        address: Joi.string().required(),
        tokenPrices: Joi.number().required(),
        decimal: Joi.number().required(),
        balance: Joi.string().required(),
        fiatValue: Joi.string().required(),
      }),
      fnList: [
        {
          // add all config here
          networkType: 'evm',
          protocol: 'wallet',
          fn: async (data) => evmSnapShotService.getPointInTimeSnapshot(data),
          isActive: true,
        },
      ],
    },
  },
}));

// Pending Model :

// account
// or organization level
// entity_id, type, config_values,
