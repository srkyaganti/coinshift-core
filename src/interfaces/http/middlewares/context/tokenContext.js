const { create: createToken, validateTokenSchema, getActiveTokensSchema } = require('../validators/schemas/token');
const { createOrg } = require('../validators/schemas/organisation');

const MODULE = 'NETWORK_TOKEN';

module.exports = {
  post: {
    '/V1/tokens': { schema: createToken, module: MODULE, actionName: 'ADD_TOKEN' },
    '/V1/tokens/organizationToken': { schema: createToken, module: MODULE, actionName: 'CREATE_ORGANISATION_TOKEN' },
    '/V1/tokens/validate': { schema: validateTokenSchema, module: MODULE, actionName: 'VALIDATE TOKEN' },
  },
  get: {
    '/V1/tokens': { module: MODULE, actionName: 'LIST_TOKEN' },
    '/V1/tokens/inactiveTokens': { module: MODULE, actionName: 'LIST_INACTIVE_TOKENS' },
    '/V1/tokens/active': {
      module: MODULE,
      actionName: 'GET_ACTIVE_TOKENS',
      schema: getActiveTokensSchema,
    },
  },
  put: {
    '/V1/tokens/:id': { module: MODULE, actionName: 'UPDATE_TOKEN' },
  },
};
