const { saveUserPreference } = require('../validators/schemas/user');

const MODULE = 'USER_PREFERENCE';

module.exports = {
  post: {
    '/V1/userPreferences': {
      schema: saveUserPreference,
      module: MODULE,
      actionName: 'SAVE_USER_PREFERENCE',
      authRequired: false,
      description: 'Save user preference',
      isApplicationHeadersRequired: false,
    },
  },
  get: {
    '/V1/userPreferences': {
      module: MODULE,
      actionName: 'GET_USER_PREFERENCE',
      authRequired: false,
      description: 'Get user preference',
      isApplicationHeadersRequired: false,
    },
  },
};
