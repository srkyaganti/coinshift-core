const { createAccounts } = require('../validators/schemas/accounts');

const MODULE = 'ACCOUNT';

module.exports = {
  post: {
    '/V1/users/organisations/accounts/bulk': {
      schema: createAccounts,
      module: MODULE,
      actionName: 'BULK_INSERT_ACCOUNTS',
      description: 'Bulk upload accounts',
    },
  },
  get: {
    '/V1/organisations/accounts': {
      module: MODULE,
      actionName: 'LIST_ACCOUNTS',
      description: 'List accounts by organisation id',
      isApplicationHeadersRequired: false,
    },
  },
};
