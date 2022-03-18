const Joi = require('joi');

module.exports = {
  importAccounts: Joi.object()
    .keys({
      source: Joi.string().valid('COINSHIFT', 'GNOSIS').required(),
      accounts: Joi.array()
        .items({
          networkId: Joi.number().required(),
          accountAddress: Joi.string().required(),
        })
        .required(),
    })
    .required(),

  createAccounts: Joi.object()
    .keys({
      source: Joi.string().valid('COINSHIFT', 'GNOSIS').required(),
      accounts: Joi.array()
        .items({
          networkId: Joi.number().required(),
          accountAddress: Joi.string().required(),
          threshold: Joi.number().required(),
          owners: Joi.array().items(Joi.string().required()).required(),
        })
        .required(),
    })
    .required(),
};
