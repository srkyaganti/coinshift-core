const Joi = require('@hapi/joi');

module.exports = {
  getSnapShot: Joi.object().keys({
    entityId: Joi.string().required(),
    entityType: Joi.string().valid('accounts').required(),
  }),
};
