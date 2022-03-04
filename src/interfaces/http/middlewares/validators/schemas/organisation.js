const Joi = require('joi');

module.exports = {
  createBulkOrg: Joi.object()
    .keys({ organisations: Joi.array().items({ name: Joi.string().trim().uppercase().required() }).required() })
    .required(),
  createOrg: Joi.object().keys({ organisationName: Joi.string().trim().required() }).required(),
  sendInvitation: Joi.object().keys({
    organisationId: Joi.string().trim().required(),
    invitees: Joi.array().items(Joi.string().required()).required(),
  }),
  orgDetail: Joi.object().keys({ organisationId: Joi.string().required() }).required(),
  changeRole: Joi.object().keys({ userId: Joi.string().required(), newRole: Joi.string().required() }).required(),
  changeOrgName: Joi.object()
    .keys({
      actionName: Joi.string().required().valid('CHANGE_ORG_NAME'),
      actionBody: Joi.object()
        .required()
        .keys({
          name: Joi.when('actionName', { is: 'CHANGE_ORG_NAME', then: Joi.required(), otherwise: Joi.optional() }),
        }),
    })
    .required(),
  userExistForOganisation: Joi.object().keys({ slug: Joi.string().required() }),
};
