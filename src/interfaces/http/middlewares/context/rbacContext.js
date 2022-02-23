const { createRole, createResourceWithActions, assignResource } = require('../validators/schemas/roles');

const MODULE = 'RBAC';

module.exports = {
  post: {
    '/V1/roles': {
      schema: createRole,
      module: MODULE,
      actionName: 'ADD_ROLE',
      permissionRules: ["loggedInUserRole == 'ADMIN'"],
      permissionRulesContextData: [{ loggedInUserRole: 'user.role.roleName' }],
      description: 'Add Role',
    },
    '/V1/roles/resources/bulk': {
      schema: createResourceWithActions,
      module: MODULE,
      actionName: 'BULK_INSERT_RESOURCES',
      description: 'Bulk upload role',
    },
    '/V1/roles/:roleId/resources/assign': {
      schema: assignResource,
      module: MODULE,
      actionName: 'BULK_ASSIGN_RESOURCES_TO_ROLE',
      description: 'Assign role to user',
    },
  },
  get: {
    '/V1/roles/resources': { module: MODULE, actionName: 'LIST_RESOURCES', description: 'List all resources of given role' },
    '/V1/roles/:roleId/resources/actions': { module: MODULE, actionName: 'LIST_RESOURCES_ACTIONS', description: 'List all actions of given role' },
    '/V1/roles': { module: MODULE, actionName: 'LIST_ROLES', description: 'List all roles' },
  },
};
