const { createInvitation, invitationApproval } = require('../validators/schemas/whitelist');

const MODULE = 'WHITELIST';

module.exports = {
  get: {
    '/V1/whitelist': {
      module: MODULE,
      isApplicationHeadersRequired: false,
      actionName: 'USER_FLOW',
      description: 'Get user flow of user',
    },
    '/V1/whitelist/list': {
      module: MODULE,
      isApplicationHeadersRequired: false,
      actionName: 'USER_FLOW',
      description: 'Get user flow of user',
    },
  },
  post: {
    '/V1/whitelist': {
      module: MODULE,
      schema: createInvitation,
      isApplicationHeadersRequired: false,
      actionName: 'ACCEPT_WHITELIST_INVITATION',
      description: 'Accept user whitelist invitation of user',
    },
  },
  patch: {
    '/V1/whitelist': {
      module: MODULE,
      schema: invitationApproval,
      isApplicationHeadersRequired: false,
      actionName: 'APPROVE_WHITELIST_INVITATION',
      description: 'Approve user whitelist invitation of user',
    },
  },
};
