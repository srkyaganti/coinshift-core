const Joi = require('joi');
const { omit } = require('ramda');
const { TRANSACTION } = require('src/constants');

const ownerOperations = omit([TRANSACTION.OPERATIONS.TRANSFER], TRANSACTION.OPERATIONS);

const _transferSchema = Joi.object()
  .required()
  .keys({
    type: Joi.string().valid().required(TRANSACTION.OPERATIONS.TRANSFER),
    to: Joi.when('type', { is: TRANSACTION.OPERATIONS.TRANSFER, then: Joi.string().required(), otherwise: Joi.string().forbidden() }),
    tokenAddress: Joi.when('type', { is: TRANSACTION.OPERATIONS.TRANSFER, then: Joi.string().required(), otherwise: Joi.string().forbidden() }),
    amount: Joi.when('type', { is: TRANSACTION.OPERATIONS.TRANSFER, then: Joi.string().required(), otherwise: Joi.string().forbidden() }),
    ownerAddress: Joi.when('type', { is: Joi.valid(ownerOperations), then: Joi.string().required(), otherwise: Joi.string().forbidden() }),
    threshold: Joi.when('type', { is: Joi.valid(ownerOperations), then: Joi.string().required(), otherwise: Joi.string().forbidden() }),
    oldOwner: Joi.when('type', { is: TRANSACTION.OPERATIONS.REPLACE_OWNER, then: Joi.string().required(), otherwise: Joi.string().forbidden() }),
    newOwner: Joi.when('type', { is: TRANSACTION.OPERATIONS.REPLACE_OWNER, then: Joi.string().required(), otherwise: Joi.string().forbidden() }),
    groupId: Joi.string().optional(),
  });

module.exports = {
  create: Joi.object()
    .required()
    .keys({
      accountId: Joi.string().uuid().required(),
      origin: Joi.string()
        .valid(...Object.values(TRANSACTION.ORIGIN))
        .required(),
      notes: Joi.string().allow('').optional(),
      executionPlatform: Joi.string().valid('GNOSIS_V1.3.0', 'GNOSIS').required(),
      operations: Joi.array().required().items(_transferSchema),
      feMetaData: Joi.object().optional(),
      addedTagNames: Joi.array().items().optional(),
      deletedTagIds: Joi.array().items().optional(),
      transactionType: Joi.string()
        .valid(...Object.values(TRANSACTION.TRANSACTION_TYPES))
        .optional(),
    }),

  captureUserAction: Joi.object()
    .required()
    .keys({
      action: Joi.string()
        .valid(...Object.values(TRANSACTION.USER_ACTION_STATUS))
        .required(),
      signature: Joi.when('action', {
        is: Joi.valid(TRANSACTION.USER_ACTION_STATUS.APPROVE, TRANSACTION.USER_ACTION_STATUS.REJECT),
        then: Joi.required(),
      }),
      transactionHash: Joi.when('action', {
        is: Joi.valid(TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE, TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE),
        then: Joi.required(),
      }),
      startBlockNumber: Joi.when('action', {
        is: Joi.valid(TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE, TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE),
        then: Joi.required(),
      }),
    }),

  captureTransactionHash: Joi.object().required().keys({
    entityId: Joi.string().required(),
    transactionHash: Joi.string().required(),
  }),
  updateTransaction: Joi.object()
    .required()
    .keys({
      addedTagNames: Joi.array().items().optional(),
      deletedTagIds: Joi.array().items().optional(),
      notes: Joi.string().allow('').optional(),
    }),

  captureProposalUserAction: Joi.object()
    .required()
    .keys({
      action: Joi.string()
        .valid(...Object.values([TRANSACTION.USER_ACTION_STATUS.PROPOSAL_APPROVE, TRANSACTION.USER_ACTION_STATUS.PROPOSAL_REJECT]))
        .required(),
      signature: Joi.string().optional(),
      notes: Joi.string().optional(),
      accountId: Joi.string().optional(),
    }),
};
