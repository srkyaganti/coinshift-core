const MODULE = 'USER_MANAGEMENT';

module.exports = {
  get: {
    '/V1/organizations/users': { module: MODULE, actionName: 'LIST_USERS' },
  },
};
