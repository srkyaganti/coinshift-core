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
      isApplicationHeadersRequired: false,
      actionName: 'ACCEPT_WHITELIST_INVITATION',
      description: 'Accept user whitelist invitation of user',
    },
  },
};
