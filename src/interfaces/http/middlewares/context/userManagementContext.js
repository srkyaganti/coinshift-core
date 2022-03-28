const { listUsers, userWithOrganisation } = require('../validators/schemas/userManagement');

const MODULE = 'USER_MANAGEMENT';

module.exports = {
  get: {
    '/V1/organisations/users': { module: MODULE, schema: listUsers, actionName: 'LIST_USERS', description: 'List all users of given organisation' },
  },
  post: {
    '/V1/users/user_organisation': {
      schema: userWithOrganisation,
      module: MODULE,
      actionName: 'ADD_USER_WITH_ORG_MAPPING',
      authRequired: false,
      description: 'Add user with org mapping',
      isApplicationHeadersRequired: false,
    },
  },
};
