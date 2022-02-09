const { create: createUser, login } = require('../validators/schemas/user');
const { networkFee } = require('../validators/schemas/networkFee');
const { create: createLabel, update: updateLabel } = require('../validators/schemas/labels');
const { create: createToken } = require('../validators/schemas/token');
const { getSnapShot } = require('../validators/schemas/snapshot');
const { createOrg, createBulkOrg, existence, sendInvitation, orgDetail } = require('../validators/schemas/organization');
const { createAccounts } = require('../validators/schemas/accounts');
const { createRole, createResourceWithActions } = require('../validators/schemas/roles');

const modules = {
  ORGANIZATION: 'ORGANIZATION',
  ACCOUNT: 'ACCOUNT',
  USER: 'USER',
  USER_MANAGEMENT: 'USER_MANAGEMENT',
  RBAC: 'RBAC',
  TOKEN: 'TOKEN',
  LABEL: 'LABEL',
  SNAPSHOT: 'SNAPSHOT',
};

module.exports = {
  post: {
    // user module
    '/V1/users/register': { schema: createUser, module: modules.USER, actionName: 'ADD_USER' },
    '/V1/users/login': { schema: login, module: modules.USER, actionName: 'LOGIN' },
    // labels module
    '/V1/labels': { schema: createLabel, module: modules.LABEL, actionName: 'ADD_LABEL' },
    // token module
    '/V1/tokens': { schema: createToken, module: modules.TOKEN, actionName: 'ADD_TOKEN' },
    // organization module
    '/V1/users/organizations/': { schema: createOrg, module: modules.ORGANIZATION, actionName: 'ADD_ORGANIZATION' },
    '/V1/users/organizations/bulk': { schema: createBulkOrg, module: modules.ORGANIZATION, actionName: 'BULK_INSERT_ORGANIZATIONS' },
    // accounts module
    '/V1/users/organizations/accounts/bulk': { schema: createAccounts, module: modules.ACCOUNT, actionName: 'BULK_INSERT_ACCOUNTS' },
    // rbac module
    '/V1/roles': {
      schema: createRole,
      module: modules.RBAC,
      actionName: 'ADD_ROLE',
      rules: [{ "loggedInUserRole == 'ADMIN'": true }],
      rulesContext: [{ loggedInUserRole: 'user.role.roleName' }],
    },
    '/V1/roles/resources/bulk': { schema: createResourceWithActions, module: modules.RBAC, actionName: 'BULK_INSERT_RESOURCES' },
    '/V1/roles/:roleId/resources/assign': { module: modules.RBAC, actionName: 'BULK_ASSIGN_RESOURCES_TO_ROLE' },
  },
  get: {
    // user module
    '/V1/users/generate/signin-key': { module: modules.USER, actionName: 'GENERATE_SIGNIN_KEY' },
    // network module
    '/V1/networkFee': { schema: networkFee, module: modules.LABEL, actionName: 'READ_LABELS' },
    '/V1/snapshot': { schema: getSnapShot, module: modules.SNAPSHOT, actionName: 'READ_SNAPSHOT' },
    // organization module
    '/V1/organizations/existence': { schema: existence, module: modules.ORGANIZATION, actionName: 'ORGANIZATION_EXISTENCE' },
    '/V1/users/organizations': { module: modules.ORGANIZATION, actionName: 'LIST_ORGANIZATIONS' },
    // account module
    '/V1/organizations/:organizationId/accounts': { schema: orgDetail, module: 'ACCOUNTS', actionName: 'LIST_ACCOUNTS' },
    // rbac module
    '/V1/roles/resources': { module: modules.RBAC, actionName: 'LIST_RESOURCES' },
    '/V1/roles/:roleId/resources/actions': { module: modules.RBAC, actionName: 'LIST_RESOURCES_ACTIONS' },
    '/V1/roles': { module: modules.RBAC, actionName: 'LIST_ROLES' },
    // user management module
    '/V1/users/organizations/:organizationId': { module: modules.USER_MANAGEMENT, actionName: 'LIST_USERS' },
  },
  put: { '/V1/labels': { schema: updateLabel } },
  patch: {
    // organization module
    '/V1/users/organizations/:organizationId/invitation/accept': {
      schema: orgDetail,
      module: modules.ORGANIZATION,
      actionName: 'ACCEPT_ORGANIZATION_INVITATION',
    },
    '/V1/users/organizations/:organizationId/invitation/send': {
      schema: sendInvitation,
      module: modules.ORGANIZATION,
      actionName: 'SEND_ORGANIZATION_INVITATION',
    },
    '/V1/users/organizations/82fb28bc-484c-4a46-8d7d-1cd8fdf800d1/token': {
      schema: orgDetail,
      module: modules.ORGANIZATION,
      actionName: 'GENERATE_TOKEN_AFTER_ORG_SELECTION',
    },
  },
};
