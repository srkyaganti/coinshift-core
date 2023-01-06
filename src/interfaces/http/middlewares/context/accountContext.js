const {
  createAccounts,
  createAccount,
  importAccounts,
  importAccountsAndInviteMembers,
  transactionAccountFilter,
  unlinkAccount,
} = require('../validators/schemas/accounts');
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
    '/V1/users/organisations/accounts/import-invite': {
      schema: importAccountsAndInviteMembers,
      module: MODULE,
      actionName: 'BULK_IMPORT_ACCOUNTS_AND_INVITE_MEMBERS',
      description: 'Bulk import accounts and invite members',
    },
    '/V1/users/organisations/accounts/calldata': {
      schema: createAccounts,
      module: MODULE,
      actionName: 'BULK_CREATE_ACCOUNTS',
      description: 'Bulk Create accounts',
    },
    '/V1/users/organisations/accounts/calldata-new': {
      schema: createAccount,
      module: MODULE,
      actionName: 'SINGLE_CREATE_ACCOUNT',
      description: 'Single create account',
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
  delete: {
    '/V1/organisations/accounts/unlink/:accountId': {
      module: MODULE,
      actionName: 'UNLINK_ACCOUNT',
      description: 'Unlink account from organisation',
    },
  },
};
