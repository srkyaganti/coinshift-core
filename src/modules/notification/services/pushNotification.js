const { define } = require('src/containerHelper');
const { clone } = require('ramda');

module.exports = define('pushNotificationService', ({ logger, httpClient, constants: { notifications }, config, notificationLogsService }) => {
  const sendPushNotification = async (connectionId, notificationName, nConfig, notificationData, message = null) => {
    logger.info(`SEND_PUSH_NOTIFICATION : Connection Id : ${connectionId}} : Notification Name : ${notificationName} : message : ${message}`);
    let res = null;
    try {
      const wsServerBaseUrl = config.WSServerBaseUrl ? config.WSServerBaseUrl : `http://127.0.0.1:3000`;
      const WSUrl = `${wsServerBaseUrl}/sendMessage`;
      console.log(`wsServerBaseUrl ${wsServerBaseUrl}`);
      const pushNotificationData = clone(notificationData);
      delete pushNotificationData.notificationLogContext;
      const payload = {
        data: nConfig.variables,
        template: {
          message,
          title: nConfig.variables && nConfig.variables.title ? nConfig.variables.title : '',
        },
      };
      res = await httpClient.post({ url: WSUrl, data: payload });
      const updatedNotificationLogData = {
        message,
        provider: notifications.PROVIDERS.WEBSOCKET,
      };
      if (notificationData && notificationData.notificationTrackingId) {
        logger.info(`push notification success response : ${connectionId} === res data = ${JSON.stringify(res.data)}`);
        updatedNotificationLogData.status = notifications.NOTIFICATION_STATUS.SENT;
      }
      if (res.status !== 200 || res.data.statusCode !== 200) {
        updatedNotificationLogData.status = notifications.NOTIFICATION_STATUS.PENDING;
        logger.error(`push notification failue response : ${connectionId} === res data = ${JSON.stringify(res.data)}`);
      }
      notificationLogsService.createOrUpdateNotificationLog(updatedNotificationLogData, notificationData.notificationTrackingId);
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
