const Joi = require('@hapi/joi');

module.exports = {
  create: Joi.array().items(
    Joi.object().keys({
      organizationId: Joi.string().required(),
      accountId: Joi.string(),
      name: Joi.string().required(),
      description: Joi.string(),
      colorCode: Joi.string().required(),
    })
  ),

  update: Joi.array().items(
    Joi.object().keys({
      id: Joi.string().required(),
      organizationId: Joi.string().required(),
      accountId: Joi.string(),
      name: Joi.string().required(),
      description: Joi.string(),
      colorCode: Joi.string().required(),
      isActive: Joi.boolean().required(),
    })
  ),
};
