const { create: createTransaction } = require('../validators/schemas/transactions');

const MODULE = 'TRANSACTIONS';

module.exports = {
  post: {
    '/V1/transactions': { schema: createTransaction, module: MODULE, actionName: 'CREATE_TRANSACTION' },
  },
};
