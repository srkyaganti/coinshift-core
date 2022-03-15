const { testNotification } = require('../validators/schemas/notification');

const MODULE = 'NOTIFICATION';

module.exports = {
  post: {
    '/V1/notifications/test': {
      schema: testNotification,
      module: MODULE,
      actionName: 'TEST_NOTIFICATION',
      authRequired: false,
      description: 'Test Notification',
      isApplicationHeadersRequired: false,
    },
  },
  get: {
    '/V1/notificationLogs/view': {
      module: MODULE,
      actionName: 'LIST_NOTIFICATION_LOGS',
      authRequired: true,
      description: 'List notification logs',
      isApplicationHeadersRequired: false,
    },
  },
  put: {
    '/V1/notificationLogs/:notificationLogId': { module: MODULE, actionName: 'UPDATE_NOTIFICATION_LOG' },
  },
};
