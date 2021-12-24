const { BAD_REQUEST } = require('http-status');

module.exports = {
  errorCodes: {
    RUNTIME_ERROR: {
      code: 'GENERIC_ERROR',
      status: BAD_REQUEST,
    },
    INVALID_REQUEST: {
      code: 'VALIDATION_ERROR',
      status: BAD_REQUEST,
    },
  },
};
