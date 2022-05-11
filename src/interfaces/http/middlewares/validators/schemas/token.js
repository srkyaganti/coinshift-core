const Joi = require('joi');

module.exports = {
  create: Joi.object().keys({
    networkId: Joi.number().required(),
    name: Joi.string().required(),
    source: Joi.string().required(),
    sourceId: Joi.string().required(),
    priceSource: Joi.string().required(),
    priceSourceId: Joi.string().required(),
    address: Joi.string().required(),
    symbol: Joi.string().required(),
    logoUrl: Joi.string().required(),
    decimal: Joi.number().required(),
    networkType: Joi.string().required(),
  }),
  validateTokenSchema: Joi.object().keys({
    networkId: Joi.number().required(),
    tokenContractAddress: Joi.string().required(),
  }),
};
