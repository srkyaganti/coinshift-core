const Joi = require('joi');

module.exports = {
  importAccounts: Joi.object()
    .keys({
      source: Joi.string().valid('COINSHIFT', 'GNOSIS').required(),
      accounts: Joi.array()
        .items({
          networkId: Joi.number().required(),
          accountAddress: Joi.string().required(),
        })
        .required(),
    })
    .required(),

  importAccountsAndInviteMembers: Joi.object().keys({
    source: Joi.string().valid('COINSHIFT', 'GNOSIS').required(),
    accounts: Joi.array().items({
      networkId: Joi.number().required(),
      accountAddress: Joi.string().required(),
      accountName: Joi.string().required(),
    }),
    invites: Joi.array().items({
      address: Joi.string().required(),
    }),
  }),

  createAccounts: Joi.object()
    .keys({
      source: Joi.string().valid('COINSHIFT', 'GNOSIS').required(),
      accounts: Joi.array()
        .items({
          networkId: Joi.number().required(),
          threshold: Joi.number().required(),
          owners: Joi.array()
            .items({ walletAddress: Joi.string().required(), name: Joi.string().allow('').required() })
            .required(),
        })
        .required(),
    })
    .required(),
  createAccount: Joi.object()
    .keys({
      source: Joi.string().valid('COINSHIFT', 'GNOSIS').required(),
      account: Joi.object()
        .keys({
          networkId: Joi.number().required(),
          threshold: Joi.number().required(),
          owners: Joi.array()
            .items({ walletAddress: Joi.string().required(), name: Joi.string().allow('').required() })
            .required(),
        })
        .required(),
    })
    .required(),
  unlinkAccount: Joi.object().keys({ accountId: Joi.string().trim().required() }).required(),
  transactionAccountFilter: Joi.object().keys({
    accountAddresses: Joi.array().required().items(Joi.string().optional()),
  }),
};
