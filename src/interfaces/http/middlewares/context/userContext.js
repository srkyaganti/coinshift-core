const {
  create: createUser,
  login,
  verify,
  safeBalance,
  ensResolver,
  validateSafeAddress,
  getSafeAddressDetail,
  deactivateUserOrgMappingSchema,
} = require('../validators/schemas/user');

const MODULE = 'USER';

module.exports = {
  post: {
    '/V1/users/register': {
      schema: createUser,
      module: MODULE,
      actionName: 'ADD_USER',
      authRequired: false,
      description: 'User registration',
      isApplicationHeadersRequired: false,
    },
    '/V1/users/login': {
      schema: login,
      module: MODULE,
      actionName: 'LOGIN',
      authRequired: false,
      description: 'User login',
      isApplicationHeadersRequired: false,
    },
    '/V1/users/safes/addresses/validate': {
      schema: validateSafeAddress,
      module: MODULE,
      actionName: 'LOGIN',
      authRequired: false,
      description: 'User login',
      isApplicationHeadersRequired: false,
    },
    '/V1/users/safes/details': {
      schema: getSafeAddressDetail,
      module: MODULE,
      actionName: 'GET_SAFE_ADDRESS_DETAIL',
      authRequired: false,
      description: 'Get safe address detail',
      isApplicationHeadersRequired: false,
    },
    '/V1/users/organisation/deactivate': {
      schema: deactivateUserOrgMappingSchema,
      module: MODULE,
      actionName: 'GET_SAFE_ADDRESS_DETAIL',
      authRequired: false,
      description: 'Get safe address detail',
      isApplicationHeadersRequired: false,
    },
  },
  get: {
    '/V1/users/generate/signin-key': {
      module: MODULE,
      actionName: 'GENERATE_SIGNIN_KEY',
      authRequired: false,
      description: 'Generate signing key',
      isApplicationHeadersRequired: false,
    },
    '/V1/users/verify': {
      module: MODULE,
      schema: verify,
      actionName: 'VERIFY_TOKEN',
      authRequired: false,
      description: 'Verify token',
      isApplicationHeadersRequired: false,
    },
    '/V1/users/safes': {
      module: MODULE,
      actionName: 'GET_SAFE_OWNERS',
      authRequired: false,
      description: 'Get safe owners from gnosis api',
      isApplicationHeadersRequired: false,
    },
    '/V1/users/safes/balance': {
      schema: safeBalance,
      module: MODULE,
      actionName: 'GET_SAFE_OWNERS_BALANCE',
      authRequired: false,
      description: 'Get safe owners balance',
      isApplicationHeadersRequired: false,
    },
    '/V1/users/ens/address': {
      schema: ensResolver,
      module: MODULE,
      actionName: 'GET_SAFE_ADDRESS_FROM_ENS',
      authRequired: false,
      description: 'Get safe address from ens',
      isApplicationHeadersRequired: false,
    },
  },
};
