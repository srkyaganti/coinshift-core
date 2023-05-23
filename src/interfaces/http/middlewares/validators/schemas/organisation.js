const Joi = require('joi').extend(require('@joi/date'));
const date = require('src/infra/support/date')();

module.exports = {
  createBulkOrg: Joi.object()
    .keys({ organisations: Joi.array().items({ name: Joi.string().trim().uppercase().required() }).required() })
    .required(),
  createOrg: Joi.object().keys({ organisationName: Joi.string().trim().required() }).required(),
  sendInvitation: Joi.object().keys({
    invitees: Joi.array().items(Joi.string().required()).required(),
  }),
  changeRole: Joi.object().keys({ userId: Joi.string().required(), newRole: Joi.string().required() }).required(),
  changeOrgSetting: Joi.object()
    .keys({
      actions: Joi.array()
        .items({
          actionName: Joi.string().required().valid('CHANGE_ORG_NAME', 'CHANGE_ORG_GAS'),
          actionBody: Joi.object()
            .keys({
              name: Joi.string().optional(),
              gasPreference: Joi.string().optional(),
            })
            .required(),
        })
        .required(),
    })
    .required(),
  userExistForOganisation: Joi.object().keys({ slug: Joi.string().optional() }),
  organisationBalance: Joi.object().keys({
    startDate: Joi.date().utc(),
    accountAddresses: Joi.array().items(Joi.string().optional()).optional(),
    endDate: Joi.date()
      .utc()
      .min(date.formatDate(date.currentMomentDateTime(), 'YYYY-MM-DD'))
      .max(date.formatDate(date.addDaysToCurrentDate(30), 'YYYY-MM-DD')),
  }),
  balanceSchema: Joi.object().keys({
    accountAddresses: Joi.array().items(Joi.string().optional()).optional(),
  }),
  nxyzNftSchema: Joi.object().keys({
    accountAddresses: Joi.array().items(Joi.string().optional()).optional(),
  }),
  invitationConfirmationSchema: Joi.object().keys({
    action: Joi.string().valid('ACCEPT', 'REJECT').required(),
  }),

  nudgeFilter: Joi.object().keys({
    safeAddress: Joi.string().required(),
    walletAddress: Joi.string().required(),
    networkId: Joi.number().required(),
  }),
};
