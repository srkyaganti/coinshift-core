const { createOrg, createBulkOrg, existence, sendInvitation, orgDetail, changeRole } = require('../validators/schemas/organisation');

const MODULE = 'ORGANIZATION';

module.exports = {
  post: {
    '/V1/users/organisations': { schema: createOrg, module: MODULE, actionName: 'ADD_MODULE', description: 'Add organisation' },
    '/V1/users/organisations/bulk': {
      schema: createBulkOrg,
      module: MODULE,
      actionName: 'BULK_INSERT_ORGANIZATIONS',
      description: 'Bulk upload organisation',
    },
  },
  get: {
    '/V1/organisations/existence': {
      schema: existence,
      module: MODULE,
      actionName: 'ORGANIZATION_EXISTENCE',
      description: 'Check organizatioj existence by organisation name',
    },
    '/V1/users/organisations': { module: MODULE, actionName: 'LIST_ORGANIZATIONS', description: 'List organisation by user id' },
  },
  patch: {
    '/V1/users/organisations/:organisationId/invitation/accept': {
      schema: orgDetail,
      module: MODULE,
      actionName: 'ACCEPT_ORGANIZATION_INVITATION',
      description: 'Accept organisation invitation',
    },
    '/V1/users/organisations/:organisationId/invitation/send': {
      schema: sendInvitation,
      module: MODULE,
      actionName: 'SEND_ORGANIZATION_INVITATION',
      description: 'Send invitation to user',
    },
    '/V1/users/organisations/:organisationId/token': {
      schema: orgDetail,
      module: MODULE,
      actionName: 'GENERATE_TOKEN_AFTER_ORG_SELECTION',
      description: 'Generate new token after organisation selection',
    },
    '/V1/users/organisations/roles': {
      schema: changeRole,
      module: MODULE,
      actionName: 'CHANGE_ROLE',
      description: 'Change role of user',
      permissionRules: ["!(loggedInUserId == userId && loggedInUserRole == 'ADMIN' && role != 'ADMIN')"],
      permissionRulesContextData: [
        { loggedInUserRole: 'user.role.roleName', loggedInUserId: 'user.id', userId: 'body.userId', role: 'body.newRole' },
      ],
    },
  },
};
