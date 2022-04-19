const { testNotification, getNotifications } = require('../validators/schemas/notification');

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
    '/V1/notifications': {
      schema: getNotifications,
      module: MODULE,
      actionName: 'LIST_NOTIFICATIONS',
      authRequired: true,
      description: 'List notifications send to user',
      isApplicationHeadersRequired: false,
    },
  },
  put: {
    '/V1/notifications/:notificationId/read': { module: MODULE, actionName: 'READ_NOTIFICATION' },
  },
};
