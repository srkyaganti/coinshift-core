const Joi = require('joi');

const transaction = {
  from: Joi.string().required(),
  to: Joi.string().required(),
  value: Joi.string().required(),
  networkId: Joi.number().required(),
  data: Joi.string().required(),
};

module.exports = {
  decodeRequest: Joi.object().keys(transaction).required(),

  decodeEnrichRequest: Joi.object().keys({
    display: Joi.string().valid('ALL', 'LEAF').required(),
    transactions: Joi.array().items(Joi.object().keys(transaction).required()).required(),
  }),
};
