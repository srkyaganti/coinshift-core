import Joi from '@hapi/joi'

module.exports = {
  create: Joi.object().keys({
    walletAddress: Joi.string().required(),
    name: Joi.string().email().required(),
    email: Joi.string().required(),
    funnel: Joi.string().required()
  })
}