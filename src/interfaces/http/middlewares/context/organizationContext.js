const { createOrg, createBulkOrg, existence, sendInvitation, orgDetail, changeRole } = require('../validators/schemas/organization');

const MODULE = 'ORGANIZATION';

module.exports = {
  post: {
    '/V1/users/organizations/': { schema: createOrg, module: MODULE, actionName: 'ADD_MODULE' },
    '/V1/users/organizations/bulk': { schema: createBulkOrg, module: MODULE, actionName: 'BULK_INSERT_ORGANIZATIONS' },
  },
  get: {
    '/V1/organizations/existence': { schema: existence, module: MODULE, actionName: 'ORGANIZATION_EXISTENCE' },
    '/V1/users/organizations': { module: MODULE, actionName: 'LIST_ORGANIZATIONS' },
  },
  patch: {
    '/V1/users/organizations/:organizationId/invitation/accept': { schema: orgDetail, module: MODULE, actionName: 'ACCEPT_ORGANIZATION_INVITATION' },
    '/V1/users/organizations/:organizationId/invitation/send': { schema: sendInvitation, module: MODULE, actionName: 'SEND_ORGANIZATION_INVITATION' },
    '/V1/users/organizations/:organizationId/token': { schema: orgDetail, module: MODULE, actionName: 'GENERATE_TOKEN_AFTER_ORG_SELECTION' },
    '/V1/users/organizations/roles': {
      schema: changeRole,
      module: MODULE,
      actionName: 'CHANGE_ROLE',
      permissionRules: ["!(loggedInUserId == userId && loggedInUserRole == 'ADMIN' && role != 'ADMIN')"],
      permissionRulesContextData: [
        { loggedInUserRole: 'user.role.roleName', loggedInUserId: 'user.id', userId: 'body.userId', role: 'body.newRole' },
      ],
    },
  },
};
