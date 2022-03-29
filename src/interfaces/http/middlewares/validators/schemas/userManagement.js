const Joi = require('joi');

module.exports = {
  listUsers: Joi.object().optional().keys({
    name: Joi.string().optional(),
    email: Joi.string().optional(),
    role: Joi.string().optional(),
    status: Joi.string().optional(),
  }),
  userWithOrganisation: Joi.object()
    .required()
    .keys({
      walletAddress: Joi.string().required(),
      title: Joi.string().allow('').optional(),
      email: Joi.string().allow('').optional(),
      name: Joi.string().optional(),
      roleName: Joi.string().required(),
    }),
};
