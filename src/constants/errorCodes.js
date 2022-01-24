const { BAD_REQUEST, UNAUTHORIZED } = require('http-status');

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
    USER_ALREADY_CREATED: {
      code: 'USER_ALREADY_CREATED',
      status: BAD_REQUEST,
    },
    USER_NOT_EXIST: {
      code: 'USER_NOT_EXIST',
      status: BAD_REQUEST,
    },
    SIGNATURE_VERIFICATION_FAILED: {
      code: 'SIGNATURE_VERIFICATION_FAILED',
      status: BAD_REQUEST,
    },
    AUTHENTICATION_FAILED: {
      code: 'AUTHENTICATION_FAILED',
      status: UNAUTHORIZED,
    },
    ENTITY_NOT_FOUND: {
      code: 'ENTITY_NOT_FOUND',
      status: BAD_REQUEST,
    },
  },
};
