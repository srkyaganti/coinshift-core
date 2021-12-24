const Joi = require('@hapi/joi');

module.exports = {
  networkFee: Joi.object().keys({
    networkType: Joi.string().required(),
    networkId: Joi.string().required(),
  }),
};
