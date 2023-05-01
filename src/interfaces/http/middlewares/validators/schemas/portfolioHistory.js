const Joi = require('joi');

module.exports = {
  createPortfolioHistoryRequest: Joi.object().keys({
    accounts: Joi.array().items({
      networkId: Joi.string().required(),
      address: Joi.string().required(),
      accountId: Joi.string().required(),
      accountName: Joi.string().optional(),
    }),
    startDate: Joi.number().required(),
    endDate: Joi.number().required(),
    interval: Joi.string().valid('MONTHLY').required(),
  }),
};
