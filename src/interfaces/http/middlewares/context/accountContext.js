const { createAccounts } = require('../validators/schemas/accounts');

const MODULE = 'ACCOUNT';

module.exports = {
  post: {
    '/V1/users/organizations/accounts/bulk': { schema: createAccounts, module: MODULE, actionName: 'BULK_INSERT_ACCOUNTS' },
  },
  get: {
    '/V1/organizations/:organizationId/accounts': { module: 'ACCOUNTS', actionName: 'LIST_ACCOUNTS' },
  },
};
