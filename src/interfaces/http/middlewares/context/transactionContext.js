const { create: createTransaction, captureUserAction } = require('../validators/schemas/transactions');

const MODULE = 'TRANSACTIONS';

module.exports = {
  post: {
    '/V1/transactions': { schema: createTransaction, module: MODULE, actionName: 'CREATE_TRANSACTION' },
    '/V1/transactions/:transactionId/user/actions': { schema: captureUserAction, module: MODULE, actionName: 'CAPTURE_USER_ACTION' },
  },
  get: {
    '/V1/transactions/:transactionId': { module: MODULE, actionName: 'READ_TRANSACTION' },
    '/V1/transactions/accounts/:accountId': { module: MODULE, actionName: 'LIST_TRANSACTION' },
  },
};
