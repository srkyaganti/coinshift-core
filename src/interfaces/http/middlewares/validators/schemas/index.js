const { create: createUser } = require('./user');
const { networkFee } = require('./networkFee');
const { create: createLabel, update: updateLabel } = require('./labels');
const { create: createToken } = require('./token');
const { getSnapShot } = require('./snapshot');
const { createOrg, existence, sendInvitation } = require('./organization');
const { createAccounts } = require('./accounts');
const { createRole, createResourceWithActions } = require('./roles');

module.exports = {
  post: {
    '/V1/users': { schema: createUser, module: 'USER', actionName: 'ADD_USER' },
    '/V1/labels': { schema: createLabel },
    '/V1/tokens': { schema: createToken },
    '/V1/users/organizations/bulk': { schema: createOrg },
    '/V1/users/organizations/accounts/bulk': { schema: createAccounts },
    '/V1/roles': {
      schema: createRole,
      module: 'ROLE',
      actionName: 'ADD_ROLE',
      rules: [{ "loggedInUserRole == 'ADMIN'": true }],
      rulesContext: [{ loggedInUserRole: 'user.role.roleName' }],
    },
    '/V1/roles/resources/bulk': {
      schema: createResourceWithActions,
      module: 'ROLE',
      actionName: 'BULK_RESOURCE_CREATION',
      rules: [{ "loggedInUserRole == 'ADMIN'": true }],
      rulesContext: [{ loggedInUserRole: 'user.role.roleName' }],
    },
  },
  get: {
    '/v1/roles': {
      module: 'ROLE',
      actionName: 'BULK_RESOURCE_CREATION',
    },
    '/V1/networkFee': { schema: networkFee },
    '/V1/snapshot': { schema: getSnapShot },
    '/V1/organizations/existence': { schema: existence },
  },
  put: {
    '/V1/labels': { schema: updateLabel },
  },
  patch: {
    '/V1/users/organizations/:organizationId/invitation/send': { schema: sendInvitation },
  },
};
