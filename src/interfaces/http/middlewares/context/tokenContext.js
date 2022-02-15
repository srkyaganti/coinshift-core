const { create: createToken } = require('../validators/schemas/token');

const MODULE = 'NETWORK_TOKEN';

module.exports = {
  post: {
    '/V1/tokens': { schema: createToken, module: MODULE, actionName: 'ADD_TOKEN' },
  },
  get: {
    '/V1/tokens': { module: MODULE, actionName: 'LIST_TOKEN' },
  },
  put: {
    '/V1/tokens/:id': { module: MODULE, actionName: 'UPDATE_TOKEN' },
  },
};
