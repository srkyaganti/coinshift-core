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
          tagIds: Joi.array().items(Joi.string().optional()).required(),
        })
    ),
  updateContact: Joi.object().required().keys({
    name: Joi.string().optional(),
    email: Joi.string().optional(),
    address: Joi.string().optional(),
  }),
};
