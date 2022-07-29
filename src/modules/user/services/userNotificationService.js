const { define } = require('src/containerHelper');

module.exports = define('userNotificationService', ({ constants: { events, NOTIFICATION_LIST }, eventService, notificationService, logger }) => {
  const userActivityNotificationEventHandler = async ({ eventName, data }) => {
    logger.info(`userActivityNotificationEventHandler init ${eventName} ${JSON.stringify(data)}`);
    const { notificationType } = data;
    const notificationName = NOTIFICATION_LIST[eventName];
    return notificationService.sendNotification(notificationName, notificationType, { userId: data.userId, ...data });
  };

  return {
    userActivityNotificationEventHandler: eventService.subscribeToAppEvent(
      [events.NOTIFICATION.USER.NEW_SIGNUP, events.NOTIFICATION.USER.NEW_ORG_CREATED],
      userActivityNotificationEventHandler
    ),
  };
});
