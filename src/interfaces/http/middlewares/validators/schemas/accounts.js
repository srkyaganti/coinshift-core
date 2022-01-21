const Joi = require('@hapi/joi');

module.exports = {
  createAccounts: Joi.object()
    .keys({
      networkId: Joi.number().required(),
      orgAccounts: Joi.array()
        .items({
          organizationId: Joi.string().required(),
          role: Joi.string().required(),
          threshold: Joi.number().required(),
          accounts: Joi.array()
            .items({
              accountAddress: Joi.string().required(),
              owners: Joi.array()
                .items({
                  walletAddress: Joi.string().required(),
                  name: Joi.string().required(),
                })
                .required(),
              threshold: Joi.number().required(),
            })
            .required(),
        })
        .required(),
    })
    .required(),
};
