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
    referralCode: Joi.string().optional().disallow(''),
  }),
  login: Joi.object()
    .keys({ walletAddress: Joi.string().required(), signature: Joi.string().required(), signinKey: Joi.string().required() })
    .required(),
  verify: Joi.object().keys({ walletAddress: Joi.string().required() }),
  safeBalance: Joi.object().keys({ accountAddress: Joi.string().required(), networkIds: Joi.array().items(Joi.number().optional()).required() }),
  ensResolver: Joi.object()
    .keys({ ens: Joi.string().required(), networkId: Joi.string().default(1).optional() })
    .required(),
  validateSafeAddress: Joi.object().keys({
    safeAddressesToValidate: Joi.array()
      .items({
        networkId: Joi.number().required(),
        safeAddress: Joi.string().required(),
      })
      .required(),
  }),
  getSafeAddressDetail: Joi.object().keys({
    requests: Joi.array()
      .items({
        networkId: Joi.number().required(),
        safeAddress: Joi.string().required(),
      })
      .required(),
  }),
  deactivateUserOrgMappingSchema: Joi.object().keys({
    userId: Joi.string().required(),
  }),
  bulkEnsResolver: Joi.object()
    .keys({
      ensArr: Joi.array().items().required(),
      networkId: Joi.number().default(1).optional(),
    })
    .required(),
  updateUserInfoSchema: Joi.object()
    .keys({
      name: Joi.string().min(3).optional(),
      email: Joi.string().allow('').email().optional(),
    })
    .min(1),
};
