const Joi = require('joi');
const { TRANSACTION } = require('src/constants');

const _transferSchema = Joi.object().required().keys({
  to: Joi.string().required(),
  tokenAddress: Joi.string().required(),
  amount: Joi.string().required(),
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
      transactionType: Joi.string()
        .valid(...Object.values(TRANSACTION.OPERATIONS))
        .required(),
      origin: Joi.string()
        .valid(...Object.values(TRANSACTION.ORIGIN))
        .required(),
      executionPlatform: Joi.string().valid('GNOSIS_V1.3.0', 'GNOSIS').required(),
      transactionBody: Joi.when('transactionType', [
        { is: TRANSACTION.OPERATIONS.TRANSFER, then: _transferSchema },
        { is: TRANSACTION.OPERATIONS.ADD_OWNER, then: _changeOwner },
        { is: TRANSACTION.OPERATIONS.REMOVE_OWNER, then: _changeOwner },
      ]),
    }),

  captureUserAction: Joi.object()
    .required()
    .keys({
      action: Joi.string()
        .valid(...Object.values(TRANSACTION.USER_ACTION_STATUS))
        .required(),
      signature: Joi.string().required(),
      transactionHash: Joi.when('action', {
        is: Joi.valid(TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE, TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE),
        then: Joi.required(),
      }),
    }),

  captureTransactionHash: Joi.object()
    .required()
    .keys({
      entityId: Joi.string().required(),
      data: Joi.object().keys({
        transactionHash: Joi.string().required(),
      }),
    }),
};
