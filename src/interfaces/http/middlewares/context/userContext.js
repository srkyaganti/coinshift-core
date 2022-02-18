const { create: createUser, login } = require('../validators/schemas/user');

const MODULE = 'USER';

module.exports = {
  post: {
    // user module
    '/V1/users/register': { schema: createUser, module: MODULE, actionName: 'ADD_USER', authRequired: false },
    '/V1/users/login': { schema: login, module: MODULE, actionName: 'LOGIN', authRequired: false },
  },
  get: {
    // user module
    '/V1/users/generate/signin-key': { module: MODULE, actionName: 'GENERATE_SIGNIN_KEY', authRequired: false },
  },
};
