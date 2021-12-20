const Joi = require('@hapi/joi')

module.exports = {
  create: Joi.object().keys({
    walletAddress: Joi.string().required(),
    name: Joi.string().required(),
    email: Joi.string().email().required(),
    funnel: Joi.string().required()
  })
}