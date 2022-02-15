const Joi = require('joi');

module.exports = {
  createTags: Joi.object()
    .required()
    .keys({
      tags: Joi.array().required().items(Joi.string().uppercase().required()),
    }),

  assignTag: Joi.object()
    .required()
    .keys({
      entityId: Joi.string().required(),
      entityType: Joi.string().valid('contact').required(),
      tags: Joi.array().required().items(Joi.string().uppercase().required()),
    }),
};
