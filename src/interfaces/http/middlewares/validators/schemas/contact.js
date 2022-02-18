const Joi = require('joi');

module.exports = {
  bulkCreate: Joi.array()
    .required()
    .items(
      Joi.object().required().keys({
        name: Joi.string().required(),
        email: Joi.string().required(),
        address: Joi.string().required(),
      })
    ),
  updateContact: Joi.object().required().keys({
    name: Joi.string().optional(),
    email: Joi.string().optional(),
    address: Joi.string().optional(),
  }),
};
