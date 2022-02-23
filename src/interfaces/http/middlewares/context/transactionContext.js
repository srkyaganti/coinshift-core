const { create: createTransaction, captureUserAction } = require('../validators/schemas/transactions');

const MODULE = 'TRANSACTION';

module.exports = {
  post: {
    '/V1/transactions': {
      schema: createTransaction,
      module: MODULE,
      actionName: 'CREATE_TRANSACTION',
      description: 'Create transaction of transaction type TRANSFER, ADD_OWNER, REMOVE_OWNER',
    },
    '/V1/transactions/:transactionId/user/actions': {
      schema: captureUserAction,
      module: MODULE,
      actionName: 'CAPTURE_USER_ACTION',
      description: 'Approve or reject or execute transaction',
    },
  },
  get: {
    '/V1/transactions/:transactionId': {
      module: MODULE,
      actionName: 'READ_TRANSACTION',
      description: 'Get complete trasaction details of transaction id',
    },
    '/V1/transactions/accounts/:accountId': { module: MODULE, actionName: 'LIST_TRANSACTION', description: 'Get recent transaction by accountId' },
  },
};
