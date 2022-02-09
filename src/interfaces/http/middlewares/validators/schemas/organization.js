const Joi = require('@hapi/joi');

module.exports = {
  createBulkOrg: Joi.object()
    .keys({ organizations: Joi.array().items({ name: Joi.string().trim().uppercase().required() }).required() })
    .required(),
  createOrg: Joi.object().keys({ organizationName: Joi.string().trim().uppercase().required() }).required(),
  existence: Joi.object().keys({ orgName: Joi.string().trim().uppercase().required() }),
  sendInvitation: Joi.object().keys({
    organizationId: Joi.string().trim().required(),
    invitees: Joi.array().items(Joi.string().required()).required(),
  }),
  orgDetail: Joi.object().keys({ organizationId: Joi.string().required() }).required(),
  changeRole: Joi.object().keys({ userId: Joi.string().required(), newRole: Joi.string().required() }).required(),
};
