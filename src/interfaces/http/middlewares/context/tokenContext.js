const { create: createToken } = require('../validators/schemas/token');

const MODULE = 'TOKEN';

module.exports = {
  post: {
    '/V1/tokens': { schema: createToken, module: MODULE, actionName: 'ADD_TOKEN' },
  },
};
