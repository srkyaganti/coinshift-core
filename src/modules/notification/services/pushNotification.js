const { define } = require('src/containerHelper');

module.exports = define('pushNotificationService', ({ logger, httpClient, constants: { notifications }, utils, config, notificationLogsService }) => {
  const sendPushNotification = async (connectionId, message = null, notificationName, nConfig, notificationData) => {
    logger.info(`SEND_PUSH_NOTIFICATION : Connection Id : ${connectionId}} : Notification Name : ${notificationName} : message : ${message}`);
    let res = null;
    try {
      let wsServerBaseUrl = config.WSServerBaseUrl ? config.WSServerBaseUrl : `http://127.0.0.1:3000`;
      let WSUrl = `${wsServerBaseUrl}/sendMessage/${connectionId}`;
      const userId = nConfig?.variables?.userId;
      const payload = {
        action: 'sendMessage',
        data: {
          message: message,
          userId: userId,
        },
      };
      res = await httpClient.post({ url: WSUrl, data: payload });

      let updatedNotificationLogData = {
        message: message,
        provider: notifications.PROVIDERS.WEBSOCKET,
      };
      if (res.status != 200) {
        (updatedNotificationLogData['status'] = notifications.NOTIFICATION_STATUS.FAILED),
          logger.error(`push notification failure response : ${connectionId} === res data = ${res.data}`);
      }
      if (notificationData && notificationData.notificationTrackingId) {
        updatedNotificationLogData['status'] = notifications.NOTIFICATION_STATUS.SENT;
        notificationLogsService.createOrUpdateNotificationLog(updatedNotificationLogData, notificationData.notificationTrackingId);
      }
      return { response: res };
    } catch (err) {
      logger.error('Error in sending push Notification', err);
    }
    return false;
  };

  return {
    sendPushNotification,
  };
});
