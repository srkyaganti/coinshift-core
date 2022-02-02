const Joi = require('@hapi/joi');

module.exports = {
  createOrg: Joi.object()
    .keys({
      organizations: Joi.array()
        .items({
          name: Joi.string().trim().uppercase().required(),
        })
        .required(),
    })
    .required(),
  existence: Joi.object().keys({
    orgName: Joi.string().trim().uppercase().required(),
  }),
  sendInvitation: Joi.object().keys({
    organizationId: Joi.string().trim().required(),
    invitees: Joi.array().items(Joi.string().required()).required(),
  }),
};
