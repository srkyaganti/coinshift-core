const Joi = require('joi').extend(require('@joi/date'));

module.exports = {
  createOrgAccount: Joi.object().keys({ accountName: Joi.string().trim().required(), accountId: Joi.string().trim().required() }).required(),
};
