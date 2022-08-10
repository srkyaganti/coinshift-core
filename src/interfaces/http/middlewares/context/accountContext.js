const { createAccounts, importAccounts, transactionAccountFilter } = require('../validators/schemas/accounts');
const { balanceSchema, nudgeFilter } = require('../validators/schemas/organisation');

const MODULE = 'ACCOUNT';

module.exports = {
  post: {
    '/V1/users/organisations/accounts/import': {
      schema: importAccounts,
      module: MODULE,
      actionName: 'BULK_IMPORT_ACCOUNTS',
      description: 'Bulk Import accounts',
    },
    '/V1/users/organisations/accounts/calldata': {
      schema: createAccounts,
      module: MODULE,
      actionName: 'BULK_CREATE_ACCOUNTS',
      description: 'Bulk Create accounts',
    },
  },
  get: {
    '/V1/organisations/accounts': {
      schema: balanceSchema,
      module: MODULE,
      actionName: 'LIST_ACCOUNTS',
      description: 'List accounts by organisation id',
      isApplicationHeadersRequired: false,
    },
    '/V1/users/organisations/accounts/transactions': {
      schema: transactionAccountFilter,
      module: MODULE,
      actionName: 'LIST_ACCOUNT_TRANSACTIONS',
      description: 'List account transactions by account id',
    },
    '/V1/users/organisations/accounts/nudge': {
      schema: nudgeFilter,
      module: MODULE,
      actionName: 'NUDGE_USER',
      description: 'Nudge User',
    },
  },
};
