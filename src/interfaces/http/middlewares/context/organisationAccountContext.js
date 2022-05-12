const { createOrgAccount } = require('../validators/schemas/organisationAccount');

const MODULE = 'ORGANISATION_ACCOUNT';

module.exports = {
  post: {
    '/V1/organisationAccount': {
      schema: createOrgAccount,
      module: MODULE,
      actionName: 'CREATE_ORGANISATION_ACCOUNT',
      description: 'Add organisation account',
    },
  },
  put: {
    '/V1/organisationAccount': {
      schema: createOrgAccount,
      module: MODULE,
      actionName: 'UPDATE_ORGANISATION_ACCOUNT',
      description: 'Update organisation account',
    },
  },
};
