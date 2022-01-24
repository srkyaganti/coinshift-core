const Joi = require('@hapi/joi');

module.exports = {
  createAccounts: Joi.object()
    .keys({
      orgAccounts: Joi.array()
        .items({
          organizationId: Joi.string().required(),
          accounts: Joi.array()
            .items({
              networkId: Joi.number().required(),
              accountAddress: Joi.string().required(),
              isImported: Joi.boolean().required(),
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
