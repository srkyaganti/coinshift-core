const Joi = require('joi');

module.exports = {
  create: Joi.object().keys({
    networkId: Joi.number().required(),
    name: Joi.string().required(),
    source: Joi.string().optional(),
    sourceId: Joi.string().optional(),
    priceSource: Joi.string().optional(),
    priceSourceId: Joi.string().optional(),
    tokenContractAddress: Joi.string().required(),
    symbol: Joi.string().required(),
    logoUrl: Joi.string().required(),
    decimal: Joi.number().required(),
    networkType: Joi.string().optional(),
    networkTokenId: Joi.string().optional(),
  }),
  validateTokenSchema: Joi.object().keys({
    networkId: Joi.number().required(),
    tokenContractAddress: Joi.string().required(),
  }),
  getActiveTokensSchema: Joi.object().keys({
    networkId: Joi.number().required(),
    tokens: Joi.array().items(Joi.string()).optional(),
  }),
};
