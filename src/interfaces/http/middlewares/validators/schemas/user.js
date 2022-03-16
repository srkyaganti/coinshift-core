const Joi = require('joi');

module.exports = {
  create: Joi.object().keys({
    walletAddress: Joi.string().required(),
    name: Joi.string().required(),
    email: Joi.string().allow('').email().required(), // add email validations
    title: Joi.string().allow('').required(),
    funnel: Joi.string().allow('', null).empty(['', null]).default('ORGANIC'),
    signature: Joi.string().required(),
    signinKey: Joi.string().required(),
  }),
  login: Joi.object()
    .keys({ walletAddress: Joi.string().required(), signature: Joi.string().required(), signinKey: Joi.string().required() })
    .required(),
  verify: Joi.object().keys({ walletAddress: Joi.string().required() }),
  safeBalance: Joi.object().keys({ accountAddress: Joi.string().required(), networkIds: Joi.array().items(Joi.number().optional()).required() }),
};
