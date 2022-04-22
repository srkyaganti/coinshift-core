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
    '/V1/notifications/:notificationId/read': { module: MODULE, actionName: 'MARK_NOTIFICATION_AS_READ' },
    '/V1/notifications/mark-all-as-read': { module: MODULE, actionName: 'MARK_ALL_NOTIFICATIONS_AS_READ' },
  },
};
