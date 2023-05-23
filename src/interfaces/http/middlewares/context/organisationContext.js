const {
  createOrg,
  createBulkOrg,
  changeOrgSetting,
  sendInvitation,
  changeRole,
  userExistForOganisation,
  organisationBalance,
  transactionListinSchema,
  invitationConfirmationSchema,
  balanceSchema,
  nxyzNftSchema,
} = require('../validators/schemas/organisation');

const MODULE = 'ORGANISATION';

module.exports = {
  post: {
    '/V1/users/organisations': {
      schema: createOrg,
      module: MODULE,
      actionName: 'ADD_MODULE',
      description: 'Add organisation',
      isApplicationHeadersRequired: false,
    },
    '/V1/users/organisations/bulk': {
      schema: createBulkOrg,
      module: MODULE,
      actionName: 'BULK_INSERT_ORGANISATIONS',
      description: 'Bulk upload organisation',
      isApplicationHeadersRequired: false,
    },
  },
  patch: {
    '/V1/users/organisations/:organisationSlug/invitation/confirmation': {
      module: MODULE,
      schema: invitationConfirmationSchema,
      actionName: 'ACCEPT_OR_REJECT_ORGANISATION_INVITATION',
      description: 'Accept or reject organisation invitation',
      isApplicationHeadersRequired: false,
    },
    '/V1/users/organisations/invitation/send': {
      schema: sendInvitation,
      module: MODULE,
      actionName: 'SEND_ORGANISATION_INVITATION',
      description: 'Send invitation to user',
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
    '/V1/organisations': {
      schema: changeOrgSetting,
      module: MODULE,
      actionName: 'UPDATE_ORGANISATION',
      description: 'Update organisation, currently only change name',
    },
  },
  get: {
    '/V1/organisations/balance': {
      schema: balanceSchema,
      module: MODULE,
      actionName: 'ORGANISATION_BALANCE',
      description: 'Show token balances of organisation',
    },
    '/V1/organisations/balance/nft': {
      schema: nxyzNftSchema,
      module: MODULE,
      actionName: 'ORGANISATION_NFT_BALANCE',
      description: 'Show token balances of organisation',
    },
    '/V1/organisations/direction/balance': {
      schema: organisationBalance,
      module: MODULE,
      actionName: 'ORGANISATION_INCOMING_OUTGOING_BALANCE',
      description: 'Show incoing/outgoing balance of organisation',
    },
    '/V1/users/organisations': {
      module: MODULE,
      actionName: 'LIST_ORGANISATION',
      description: 'Show all organisation of users',
      isApplicationHeadersRequired: false,
    },
    '/V1/users/organisations/transactions': {
      schema: transactionListinSchema,
      module: MODULE,
      actionName: 'LIST_ORGANISATION_TRANSACTIONS',
      description: 'Show all transactions of users for given organisation',
    },
    '/V1/organisations/transaction/history': {
      module: MODULE,
      actionName: 'TRANSACTION_HISTORY',
      description: 'Get transaction Historic balance of user',
    },
    '/V1/users/organisations/exist': {
      schema: userExistForOganisation,
      module: MODULE,
      actionName: 'USER_ORGANISATION_NETWORK',
      description: 'Is user part of organisation',
      isApplicationHeadersRequired: false,
    },
    '/V1/users/organisations/:slug/details': {
      module: MODULE,
      actionName: 'ORGANISATION_DETAILS',
      description: 'Organisation details by slug',
      isApplicationHeadersRequired: false,
    },
  },
  delete: {
    '/V1/organisations': {
      module: MODULE,
      actionName: 'DELETE_ORGANISATION',
      description: 'Delete organisation',
    },
  },
};
