const Joi = require('joi');

module.exports = {
  createAccounts: Joi.object()
    .keys({
      orgAccounts: Joi.array()
        .items({
          organisationSlug: Joi.string().required(),
          accounts: Joi.array()
            .items({
              networkId: Joi.number().required(),
              source: Joi.string().valid('COINSHIFT', 'GNOSIS').required(),
              isImported: Joi.boolean().required(),
              accountAddress: Joi.when('isImported', { is: true, then: Joi.string().required(), otherwise: Joi.forbidden() }),
              owners: Joi.array()
                .items({ walletAddress: Joi.string().required(), name: Joi.string().allow('').required() })
                .required(),
              threshold: Joi.number().required(),
            })
            .required(),
        })
        .required(),
    })
    .required(),
};
