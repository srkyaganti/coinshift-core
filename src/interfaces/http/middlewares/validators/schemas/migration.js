const Joi = require('joi');

module.exports = {
  sync: Joi.object().keys({
    accountId: Joi.string().required(),
    signature: Joi.string().optional(),
  }),
};
