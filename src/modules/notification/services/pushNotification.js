const { define } = require('src/containerHelper');

module.exports = define('pushNotificationService', ({ logger, httpClient, constants: { notifications }, config, notificationLogsService }) => {
  const sendPushNotification = async (connectionId, notificationName, nConfig, notificationData, message = null) => {
    logger.info(`SEND_PUSH_NOTIFICATION : Connection Id : ${connectionId}} : Notification Name : ${notificationName} : message : ${message}`);
    let res = null;
    try {
      const wsServerBaseUrl = config.WSServerBaseUrl ? config.WSServerBaseUrl : `http://127.0.0.1:3000`;
      const WSUrl = `${wsServerBaseUrl}/sendMessage/${connectionId}`;
      console.log(`wsServerBaseUrl ${wsServerBaseUrl}`);
      const userId = nConfig?.variables?.userId;
      const payload = {
        action: 'sendMessage',
        data: {
          message,
          userId,
        },
      };
      res = await httpClient.post({ url: WSUrl, data: payload });

      const updatedNotificationLogData = {
        message,
        provider: notifications.PROVIDERS.WEBSOCKET,
      };
      if (res.status !== 200) {
        updatedNotificationLogData.status = notifications.NOTIFICATION_STATUS.FAILED;
        logger.error(`push notification failure response : ${connectionId} === res data = ${res.data}`);
      }
      if (notificationData && notificationData.notificationTrackingId) {
        updatedNotificationLogData.status = notifications.NOTIFICATION_STATUS.SENT;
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
