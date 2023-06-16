const Joi = require('joi');
const { join } = require('ramda');
const { TRANSACTION } = require('src/constants');

// const transactionTransferOptions = [TRANSACTION.OPERATIONS.ERC20_OUTGOING, TRANSACTION.OPERATIONS.ERC20_INCOMING];
// const ownerOperations = omit(transactionTransferOptions, TRANSACTION.OPERATIONS);
// const ops = Object.keys(ownerOperations);
const ops = [TRANSACTION.OPERATIONS.ADD_OWNER, TRANSACTION.OPERATIONS.REMOVE_OWNER];
const opsThreshold = [TRANSACTION.OPERATIONS.ADD_OWNER, TRANSACTION.OPERATIONS.REMOVE_OWNER, TRANSACTION.OPERATIONS.CHANGE_THRESHOLD];
const streamsOperations = [
  TRANSACTION.OPERATIONS.SUPER_TOKEN_OUTGOING_STREAM,
  TRANSACTION.OPERATIONS.SUPER_TOKEN_UPDATE_STREAM,
  TRANSACTION.OPERATIONS.SUPER_TOKEN_STOP_STREAM,
];
const _transferSchema = Joi.object()
  .required()
  .keys({
    name: Joi.when('type', {
      is: TRANSACTION.OPERATIONS.ERC20_OUTGOING,
      then: Joi.string().optional().default(''),
      otherwise: Joi.string().forbidden(),
    }),
    type: Joi.string()
      .valid(...Object.keys(TRANSACTION.OPERATIONS))
      .required(),
    rawData: Joi.when('type', {
      is: Joi.valid(TRANSACTION.OPERATIONS.ETH_SEND_TRANSACTION, TRANSACTION.OPERATIONS.PERSONAL_SIGN),
      then: Joi.string().required(),
      otherwise: Joi.string().forbidden(),
    }),
    value: Joi.when('type', {
      is: Joi.valid(TRANSACTION.OPERATIONS.ETH_SEND_TRANSACTION),
      then: Joi.string().optional(),
      otherwise: Joi.string().forbidden(),
    }),
    from: Joi.when('type', {
      is: Joi.valid(TRANSACTION.OPERATIONS.ETH_SEND_TRANSACTION),
      then: Joi.string().optional(),
      otherwise: Joi.string().forbidden(),
    }),
    to: Joi.when('type', {
      is: Joi.valid(TRANSACTION.OPERATIONS.ERC20_OUTGOING, ...streamsOperations, TRANSACTION.OPERATIONS.ETH_SEND_TRANSACTION),
      then: Joi.string().required(),
      otherwise: Joi.string().forbidden(),
    }),
    tokenAddress: Joi.when('type', {
      is: Joi.valid(TRANSACTION.OPERATIONS.ERC20_OUTGOING, ...streamsOperations),
      then: Joi.string().required(),
      otherwise: Joi.string().forbidden(),
    }),
    amount: Joi.when('type', {
      is: Joi.valid(
        TRANSACTION.OPERATIONS.ERC20_OUTGOING,
        TRANSACTION.OPERATIONS.SUPER_TOKEN_OUTGOING_STREAM,
        TRANSACTION.OPERATIONS.SUPER_TOKEN_UPDATE_STREAM
      ),
      then: Joi.string().required(),
      otherwise: Joi.string().forbidden(),
    }),
    owner: Joi.when('type', {
      is: Joi.valid(...ops),
      then: Joi.string().required(),
      otherwise: Joi.string().forbidden(),
    }),
    flowRate: Joi.when('type', {
      is: Joi.valid(TRANSACTION.OPERATIONS.SUPER_TOKEN_OUTGOING_STREAM, TRANSACTION.OPERATIONS.SUPER_TOKEN_UPDATE_STREAM),
      then: Joi.number().unsafe().required(),
    }),
    interval: Joi.when('type', {
      is: Joi.valid(TRANSACTION.OPERATIONS.SUPER_TOKEN_OUTGOING_STREAM, TRANSACTION.OPERATIONS.SUPER_TOKEN_UPDATE_STREAM),
      then: Joi.string().required(),
    }),
    threshold: Joi.when('type', {
      is: Joi.valid(...opsThreshold),
      then: Joi.number().required(),
      otherwise: Joi.number().forbidden(),
    }),
    oldOwner: Joi.when('type', {
      is: TRANSACTION.OPERATIONS.REPLACE_OWNER,
      then: Joi.string().required(),
      otherwise: Joi.string().optional(),
    }),
    newOwner: Joi.when('type', {
      is: TRANSACTION.OPERATIONS.REPLACE_OWNER,
      then: Joi.string().required(),
      otherwise: Joi.string().optional(),
    }),
    metaInfo: Joi.when('type', {
      switch: [
        {
          is: Joi.valid(TRANSACTION.OPERATIONS.ERC20_OUTGOING, ...streamsOperations),
          then: Joi.object().keys({
            amount: Joi.when('type', {
              is: Joi.valid(TRANSACTION.OPERATIONS.SUPER_TOKEN_STOP_STREAM),
              then: Joi.optional().allow(''),
              otherwise: Joi.required(),
            }),
            batchName: Joi.string().optional().allow(''),
            denomination: Joi.string().required().allow(''),
            ens: Joi.string().optional().allow(''),
            fiatAmount: Joi.string().optional().allow(''),
            fiatCurrency: Joi.string().optional().allow(''),
            intervalData: Joi.when('type', {
              is: Joi.valid(...streamsOperations),
              then: Joi.object().keys({
                label: Joi.string().required(),
                value: Joi.string().required(),
                seconds: Joi.number().required(),
              }),
              otherwise: Joi.forbidden(),
            }),
            name: Joi.string().optional().allow(''),
            source: Joi.string().optional().allow(''),
            tags: Joi.array()
              .items({
                label: Joi.string().optional().allow(''),
                value: Joi.string().optional().allow(''),
                colorCode: Joi.string().optional().allow(null, ''),
              })
              .optional(),
            version: Joi.string().required().valid('V1'),
          }),
        },
        {
          is: TRANSACTION.OPERATIONS.CHANGE_THRESHOLD,
          then: Joi.object().keys({
            ownersCount: Joi.number().required(),
            oldThreshold: Joi.number().required(),
            newThreshold: Joi.number().required(),
            version: Joi.string().required().valid('V1'),
          }),
        },
        {
          is: TRANSACTION.OPERATIONS.ADD_OWNER,
          then: Joi.object().keys({
            oldOwnersCount: Joi.number().required(),
            newOwnersCount: Joi.number().required(),
            newOwner: Joi.string().required(),
            oldThreshold: Joi.number().required(),
            newThreshold: Joi.number().required(),
            version: Joi.string().required().valid('V1'),
          }),
        },
        {
          is: TRANSACTION.OPERATIONS.REMOVE_OWNER,
          then: Joi.object().keys({
            oldOwnersCount: Joi.number().required(),
            newOwnersCount: Joi.number().required(),
            oldOwner: Joi.string().required(),
            oldOwnerName: Joi.string().allow('').allow(null).optional(),
            oldThreshold: Joi.number().required(),
            newThreshold: Joi.number().required(),
            version: Joi.string().required().valid('V1'),
          }),
        },
        {
          is: TRANSACTION.OPERATIONS.REPLACE_OWNER,
          then: Joi.object().keys({
            oldOwner: Joi.string().required(),
            newOwner: Joi.string().required(),
            version: Joi.string().required().valid('V1'),
          }),
        },
        {
          is: Joi.valid(TRANSACTION.OPERATIONS.ETH_SEND_TRANSACTION),
          then: Joi.object().keys({
            appMeta: Joi.object().keys({
              name: Joi.string().required(),
              description: Joi.string().optional(),
              icons: Joi.array().items(Joi.string()).optional(),
              url: Joi.string().optional(),
            }),
          }),
        },
      ],
    }),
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
      isProposal: Joi.boolean().default(false).optional(),
      executionPlatform: Joi.string().valid('GNOSIS_V1.3.0', 'GNOSIS').required(),
      operations: Joi.array().required().items(_transferSchema),
      feMetaData: Joi.object().optional(),
      tagIds: Joi.array().items().optional(),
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
      signingType: Joi.when('action', {
        is: Joi.valid(TRANSACTION.USER_ACTION_STATUS.APPROVE, TRANSACTION.USER_ACTION_STATUS.REJECT),
        then: Joi.required(),
      }),
      transactionHash: Joi.when('action', {
        is: Joi.valid(TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE, TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE),
        then: Joi.required(),
      }),
    }),

  captureTransactionHash: Joi.object().required().keys({
    entityId: Joi.string().required(),
    transactionHash: Joi.string().required(),
  }),

  captureTransactionHashAndInviteUsers: Joi.object()
    .required()
    .keys({
      transactionHash: Joi.string().required(),
      invites: Joi.array()
        .items(Joi.object().keys({ address: Joi.string().required() }))
        .required(),
      source: Joi.string().valid('COINSHIFT', 'GNOSIS').required(),
      account: Joi.object()
        .keys({
          networkId: Joi.number().required(),
          threshold: Joi.number().required(),
          owners: Joi.array()
            .items({ walletAddress: Joi.string().required(), name: Joi.string().allow('').required() })
            .required(),
          accountName: Joi.string().required(),
        })
        .required(),
    }),

  updateTransaction: Joi.object()
    .required()
    .keys({
      tagIds: Joi.array().items().optional(),
      notes: Joi.string().allow('').optional(),
    }),
  updateTransactionTags: Joi.object().required().keys({
    tagIds: Joi.array().items().optional(),
  }),
  updateTransactionNotes: Joi.object()
    .required()
    .keys({
      notes: Joi.string().allow('').optional(),
    }),

  captureProposalUserAction: Joi.object()
    .required()
    .keys({
      action: Joi.string()
        .valid(...Object.values([TRANSACTION.USER_ACTION_STATUS.PROPOSAL_APPROVE, TRANSACTION.USER_ACTION_STATUS.PROPOSAL_DISCARD]))
        .required(),
      notes: Joi.string().optional(),
    }),

  getTransactionsReportFilter: Joi.object()
    .optional()
    .keys({
      accountIds: Joi.array().items(Joi.string().required()).required(),
    }),

  getFilterReport: Joi.object()
    .required()
    .keys({
      accountIds: Joi.array().items(Joi.string().required()).required(),
      from: Joi.array().items(Joi.string().required()).required(),
      to: Joi.array().items(Joi.string().required()).required(),
      tags: Joi.array().items(Joi.string().required()).required(),
      assets: Joi.array().items(Joi.string().required()).required(),
      payment_mode: Joi.array().items(Joi.string().valid('SUPERFLUID', 'MASS_PAYOUT').required()).required(),
      include_external_transactions: Joi.boolean().default(false).required(),
      start_date: Joi.date().timestamp('unix').required(),
      end_date: Joi.date().timestamp('unix').required(),
      transaction_type: Joi.array().items(Joi.string().valid('INCOMING', 'OUTGOING', 'SWAP').required()).required(),
      status: Joi.array().items(Joi.string().valid('SUCCESS', 'FAILED', 'REJECTED').required()).required(),
    }),

  validateStream: Joi.object().required().keys({
    sender: Joi.string().required(),
    receiver: Joi.string().required(),
    tokenAddress: Joi.string().required(),
    networkId: Joi.string().required(),
    flowType: Joi.string().optional(),
  }),

  validateStreams: Joi.object()
    .required()
    .keys({
      sender: Joi.string().required(),
      networkId: Joi.string().required(),
      receivers: Joi.array().items({
        receiver: Joi.string().required(),
        tokenAddress: Joi.string().required(),
      }),
    }),
  getCashflow: Joi.object().keys({
    accountAddresses: Joi.array().items(Joi.string().optional()).optional(),
    startDate: Joi.date().required(),
    endDate: Joi.date().required(),
  }),
};
