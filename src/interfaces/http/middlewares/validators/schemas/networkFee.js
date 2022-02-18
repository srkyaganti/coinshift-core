const Joi = require('joi');

module.exports = {
  networkFee: Joi.object().keys({
    networkType: Joi.string().required(),
    networkId: Joi.string().required(),
  }),
};
