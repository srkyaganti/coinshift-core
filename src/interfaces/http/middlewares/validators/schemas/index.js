const { create: createUser, login } = require('./user');
const { networkFee } = require('./networkFee');
const { create: createLabel, update: updateLabel } = require('./labels');
const { create: createToken } = require('./token');
const { getSnapShot } = require('./snapshot');
const { createOrg, createBulkOrg, existence, sendInvitation, orgDetail } = require('./organization');
const { createAccounts } = require('./accounts');
const { createRole, createResourceWithActions } = require('./roles');

const modules = {
  ORGANIZATION: 'ORGANIZATION',
  ACCOUNT: 'ACCOUNT',
  USER: 'USER',
  ROLE: 'ROLE',
  TOKEN: 'TOKEN',
  LABEL: 'LABEL',
};

module.exports = {
  post: {
    '/V1/users/register': { schema: createUser, module: modules.USER, actionName: 'ADD_USER' },
    '/V1/users/login': { schema: login, module: modules.USER, actionName: 'LOGIN' },
    '/V1/labels': { schema: createLabel, module: modules.LABEL, actionName: 'ADD_LABEL' },
    '/V1/tokens': { schema: createToken, module: modules.TOKEN, actionName: 'ADD_TOKEN' },
    '/V1/users/organizations/': { schema: createOrg, module: modules.ORGANIZATION, actionName: 'ADD_ORGANIZATION' },
    '/V1/users/organizations/bulk': { schema: createBulkOrg, module: modules.ORGANIZATION, actionName: 'BULK_INSERT_ORGANIZATIONS' },
    '/V1/users/organizations/accounts/bulk': { schema: createAccounts, module: modules.ACCOUNT, actionName: 'BULK_INSERT_ACCOUNTS' },
    '/V1/roles': {
      schema: createRole,
      module: modules.ROLE,
      actionName: 'ADD_ROLE',
      rules: [{ "loggedInUserRole == 'ADMIN'": true }],
      rulesContext: [{ loggedInUserRole: 'user.role.roleName' }],
    },
    '/V1/roles/resources/bulk': { schema: createResourceWithActions, module: modules.ROLE, actionName: 'BULK_INSERT_RESOURCES' },
  },
  get: {
    '/V1/users/generate/signin-key': { module: modules.USER, actionName: 'GENERATE_SIGNIN_KEY' },
    '/V1/roles': { module: modules.ROLE, actionName: 'LIST_ROLES' },
    '/V1/networkFee': { schema: networkFee, module: modules.LABEL, actionName: 'READ_LABELS' },
    '/V1/snapshot': { schema: getSnapShot },
    '/V1/organizations/existence': { schema: existence, module: modules.ORGANIZATION, actionName: 'ORGANIZATION_EXISTENCE' },
    '/V1/users/organizations': { module: modules.ORGANIZATION, actionName: 'LIST_ORGANIZATIONS' },
    '/V1/organizations/:organizationId/accounts': { schema: orgDetail, module: 'ACCOUNTS', actionName: 'LIST_ACCOUNTS' },
  },
  put: { '/V1/labels': { schema: updateLabel } },
  patch: {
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
