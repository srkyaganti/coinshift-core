const Joi = require('joi');

module.exports = {
  bulkCreate: Joi.array()
    .required()
    .items(
      Joi.object()
        .required()
        .keys({
          name: Joi.string().allow('').optional(),
          email: Joi.string().allow('').optional(),
          address: Joi.string().required(),
          tagNames: Joi.array().items(Joi.string().uppercase().trim().optional()).optional(),
        })
    ),
  updateContact: Joi.object().required().keys({
    name: Joi.string().optional(),
    email: Joi.string().optional(),
    address: Joi.string().optional(),
  }),
};
