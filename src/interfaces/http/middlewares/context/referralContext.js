const { createReferral, deactivate, stats } = require('../validators/schemas/referral');

const MODULE = 'REFERRAL';

module.exports = {
  post: {
    '/V1/referral': {
      schema: createReferral,
      module: MODULE,
      actionName: 'CREATE_REFERRAL',
      description: 'Create Referral',
    },
  },
  get: {
    '/V1/referral/list': {
      module: MODULE,
      actionName: 'GET_REFERRAL_LIST',
      description: 'Get List of Referral',
    },

    '/V1/referral/stats': {
      schema: stats,
      module: MODULE,
      actionName: 'GET_REFERRAL_STATS',
      description: 'Get Stats of Affiliates',
    },
  },
  patch: {
    '/V1/referral/deactivate': {
      schema: deactivate,
      module: MODULE,
      actionName: 'DEACTIVATE_REFERRAL',
      description: 'Deactivate Referral',
    },
  },
};
