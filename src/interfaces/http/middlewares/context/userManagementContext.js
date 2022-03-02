const { listUsers } = require('../validators/schemas/userManagement');

const MODULE = 'USER_MANAGEMENT';

module.exports = {
  get: {
    '/V1/organisations/users': { module: MODULE, schema: listUsers, actionName: 'LIST_USERS', description: 'List all users of given organisation' },
  },
};
