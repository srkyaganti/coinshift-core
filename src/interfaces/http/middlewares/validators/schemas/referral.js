const Joi = require('joi');

module.exports = {
  createReferral: Joi.object().keys({
    affiliate: Joi.string().not(Joi.number()).required(),
    limit: Joi.number().min(1).max(512).optional().default(20),
  }),
  deactivate: Joi.object().keys({
    referralCode: Joi.string().required(),
  }),
  stats: Joi.object().keys({
    affiliate: Joi.string().required(),
  }),
};
