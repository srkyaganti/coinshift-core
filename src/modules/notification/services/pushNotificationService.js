const { define } = require('src/containerHelper');
const { clone, omit } = require('ramda');

module.exports = define('pushNotificationService', ({ logger, httpClient, constants: { notifications }, config, notificationLogService }) => {
  const sendPushNotification = async (connectionId, notificationName, nConfig, notificationData, actionObject = {}, message = null) => {
    logger.info(`SEND_PUSH_NOTIFICATION : Connection Id : ${connectionId}} : Notification Name : ${notificationName} : message : ${message}`);
    let res = null;
    try {
      const wsServerBaseUrl = config.WSServerBaseUrl ? config.WSServerBaseUrl : `http://127.0.0.1:3000`;
      const WSUrl = `${wsServerBaseUrl}/sendMessage`;
      logger.info(`WSUrl--- ${WSUrl}`);
      const pushNotificationData = clone(notificationData);
      delete pushNotificationData.notificationLogContext;
      const payload = {
        renderType: nConfig.variables.renderType,
        data: omit(['renderType', 'title'], nConfig.variables),
        notificationName,
        actionName: nConfig.variables.actionName,
        template: {
          message,
          title: nConfig.variables && nConfig.variables.title ? nConfig.variables.title : '',
        },
        action: actionObject,
      };
      res = await httpClient.post({ url: WSUrl, data: payload });
      const updatedNotificationLogData = {
        message,
        provider: notifications.PROVIDERS.WEBSOCKET,
        payload,
        renderType: payload.renderType,
        senderId: nConfig.variables.senderId,
      };
      if (notificationData && notificationData.notificationTrackingId) {
        logger.info(`push notification success response === res data = ${JSON.stringify(res.data)}`);
        updatedNotificationLogData.status = notifications.NOTIFICATION_STATUS.SENT;
      }
      if (res.status !== 200 || res.data.statusCode !== 200) {
        updatedNotificationLogData.status = notifications.NOTIFICATION_STATUS.PENDING;
        logger.error(`push notification failue response : ${connectionId} === res data = ${JSON.stringify(res.data)}`);
      }
      notificationLogService.createOrUpdateNotificationLog(updatedNotificationLogData, notificationData.notificationTrackingId);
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
