const {
  create: createTransaction,
  captureUserAction,
  captureTransactionHash,
  updateTransaction,
  updateTransactionTags,
  updateTransactionNotes,
  captureProposalUserAction,
  getTransactionsReportFilter,
  getFilterReport,
  validateStream,
  validateStreams,
  getCashflow,
  captureTransactionHashAndInviteUsers,
} = require('../validators/schemas/transactions');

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
    '/V1/transactions/hash': {
      schema: captureTransactionHash,
      module: MODULE,
      actionName: 'CAPTURE_TRANSACTION_HASH',
      description: 'Capture transaction hash of given entity. Entity id can be accountId or transactionId',
    },
    '/V1/transactions/safe': {
      schema: captureTransactionHashAndInviteUsers,
      module: MODULE,
      actionName: 'CAPTURE_TRANSACTION_HASH_AND_INVITE_USERS',
      description: 'Capture transaction hash and invite users',
    },
    '/V1/transactions/:transactionId/proposal/confirmation': {
      schema: captureProposalUserAction,
      module: MODULE,
      actionName: 'CAPTURE_PROPOSAL USER_ACTION',
      description: 'Approve or reject a proposal',
    },
    '/V1/transactions/validate/stream': {
      schema: validateStream,
      module: MODULE,
      actionName: 'VALIDATE_STREAM',
      description: 'Validate Stream',
    },
    '/V1/transactions/validate/streams': {
      schema: validateStreams,
      module: MODULE,
      actionName: 'VALIDATE_BULK_STREAM',
      description: 'Validate Bulk Stream',
    },
  },
  get: {
    '/V1/transactions/test': {
      module: MODULE,
      actionName: 'TEST_TRANSACTION',
      description: 'testing cashflow',
      schema: getCashflow,
    },
    '/V1/transactions/cashflow': {
      module: MODULE,
      actionName: 'READ_CASHFLOW',
      description: 'get cashflow list',
      schema: getCashflow,
    },
    '/V1/transactions/:transactionId': {
      module: MODULE,
      actionName: 'READ_TRANSACTION',
      description: 'Get complete trasaction details of transaction id',
    },
    '/V1/transactions/:transactionId/executable': {
      module: MODULE,
      actionName: 'CHECK_TRANSACTION_EXECUTABLE',
      description: 'Check if transaction is executable or not',
    },
    '/api/V1/transactions/export/filter': {
      module: getTransactionsReportFilter,
      actionName: 'GET_TRANSACTIONS_REPORT_FILTERS',
      description: 'get export transaction filters',
    },
    '/api/V1/transactions/export': {
      module: getFilterReport,
      actionName: 'GET_REPORT_FILTERS',
      description: 'get report of filters from transaction',
    },
  },
  put: {
    '/V1/transactions/:transactionId': {
      schema: updateTransaction,
      module: MODULE,
      actionName: 'UPDATE_TRANSACTION',
      description: 'Update trasaction details of transaction id',
    },
  },
  patch: {
    '/V1/transactions/:transactionId/tags': {
      schema: updateTransactionTags,
      module: MODULE,
      actionName: 'UPDATE_TRANSACTION_TAGS',
      description: 'Update trasaction tags of transaction id',
    },
    '/V1/transactions/:transactionId/notes': {
      schema: updateTransactionNotes,
      module: MODULE,
      actionName: 'UPDATE_TRANSACTION_NOTES',
      description: 'Update trasaction notes of transaction id',
    },
  },
};
