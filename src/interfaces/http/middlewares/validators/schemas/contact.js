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

  create: Joi.object().keys({
    name: Joi.string().allow('').optional(),
    email: Joi.string().allow('').optional(),
    address: Joi.string().required(),
    tagIds: Joi.array().items(Joi.string().optional()).optional(),
    tagNames: Joi.array().items(Joi.string().optional()).optional(),
    networkIds: Joi.array().items(Joi.number().optional()).optional(),
  }),

  updateContact: Joi.object()
    .required()
    .keys({
      name: Joi.string().allow('').optional(),
      email: Joi.string().allow('').optional(),
      address: Joi.string().optional(),
      tagIds: Joi.array().items(Joi.string().optional()).optional(),
      tagNames: Joi.array().items(Joi.string().optional()).optional(),
      networkIds: Joi.array().items(Joi.number().optional()).optional(),
      addedNetworkIds: Joi.array().items(Joi.number().optional()).optional(),
      deletedNetworkIds: Joi.array().items(Joi.number().optional()).optional(),
    }),
};
