const { BAD_REQUEST, UNAUTHORIZED, FORBIDDEN } = require('http-status');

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
    SIGNUP_PROCESS_INCOMPLETE: {
      code: 'SIGNUP_PROCESS_INCOMPLETE',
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
    AUTHORIZATION_FAILED: {
      code: 'AUTHORIZATION_FAILED',
      status: UNAUTHORIZED,
    },
    RESOURCE_FORBIDDEN: {
      code: 'RESOURCE_FORBIDDEN',
      status: FORBIDDEN,
    },
    ENTITY_NOT_FOUND: {
      code: 'ENTITY_NOT_FOUND',
      status: BAD_REQUEST,
    },
  },
};
