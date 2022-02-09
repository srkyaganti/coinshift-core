const MODULE = 'USER_MANAGEMENT';

module.exports = {
  get: {
    '/V1/users/organizations/:organizationId': { module: MODULE, actionName: 'LIST_USERS' },
  },
};
