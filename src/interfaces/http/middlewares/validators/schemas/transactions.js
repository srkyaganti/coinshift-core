const Joi = require('joi');

const _transferSchema = Joi.object().required().keys({
  to: Joi.string().required(),
  tokenAddress: Joi.string().required(),
  balance: Joi.string().required(),
});

const _changeOwner = Joi.object().required().keys({
  ownerAddress: Joi.string().required(),
  threshold: Joi.string().required(),
});

module.exports = {
  create: Joi.object()
    .required()
    .keys({
      accountId: Joi.string().uuid().required(),
      transactionType: Joi.string().valid('TRANSFER', 'ADD_OWNER', 'REMOVE_OWNER').required(),
      signature: Joi.string().required(),
      origin: Joi.string().valid('GNOSIS_API', 'MULTISAFE_CORE', 'COINSHIFT_CORE').required(),
      executionPlatform: Joi.string().valid('GNOSIS_V1.3.0', 'GNOSIS').required(),
      transactionBody: Joi.when('transactionType', [
        { is: 'TRANSFER', then: _transferSchema },
        { is: 'ADD_OWNER', then: _changeOwner },
        { is: 'REMOVE_OWNER', then: _changeOwner },
      ]),
    }),

  captureUserAction: Joi.object()
    .required()
    .keys({
      action: Joi.string().valid('APPROVE', 'REJECT', 'APPROVE_EXECUTE', 'REJECT_EXECUTE').required(),
      signature: Joi.string().required(),
    }),
};
