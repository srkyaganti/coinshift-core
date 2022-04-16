const Joi = require('joi');

module.exports = {
  createInvitation: Joi.object()
    .required()
    .keys({
      walletAddress: Joi.string().required(),
      email: Joi.string().required(),
      twitter: Joi.string().allow('').optional(),
      discord: Joi.string().allow('').optional(),
      telegram: Joi.string().allow('').optional(),
    }),

  invitationApproval: Joi.object()
    .required()
    .keys({
      walletAddresses: Joi.array().items(Joi.string().required()).required(),
    }),
};
