const Joi = require('joi');

module.exports = {
  createBulkOrg: Joi.object()
    .keys({ organisations: Joi.array().items({ name: Joi.string().trim().uppercase().required() }).required() })
    .required(),
  createOrg: Joi.object().keys({ organisationName: Joi.string().trim().uppercase().required() }).required(),
  existence: Joi.object().keys({ orgName: Joi.string().trim().uppercase().required() }),
  sendInvitation: Joi.object().keys({
    organisationId: Joi.string().trim().required(),
    invitees: Joi.array().items(Joi.string().required()).required(),
  }),
  orgDetail: Joi.object().keys({ organisationId: Joi.string().required() }).required(),
  changeRole: Joi.object().keys({ userId: Joi.string().required(), newRole: Joi.string().required() }).required(),
};
