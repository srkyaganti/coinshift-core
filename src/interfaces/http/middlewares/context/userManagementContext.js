const MODULE = 'USER_MANAGEMENT';

module.exports = {
  get: {
    '/V1/organisations/users': { module: MODULE, actionName: 'LIST_USERS', description: 'List all users of given organisation' },
  },
};
