const Joi = require('joi');

module.exports = {
  createAccounts: Joi.object()
    .keys({
      orgAccounts: Joi.array()
        .items({
          organisationId: Joi.string().required(),
          accounts: Joi.array()
            .items({
              networkId: Joi.number().required(),
              // accountAddress: Joi.string().required(),
              source: Joi.string().valid('COINSHIFT', 'GNOSIS').required(),
              owners: Joi.array().items({ walletAddress: Joi.string().required(), name: Joi.string().required() }).required(),
              threshold: Joi.number().required(),
            })
            .required(),
        })
        .required(),
    })
    .required(),
};
