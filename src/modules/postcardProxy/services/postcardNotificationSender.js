const { define } = require('src/containerHelper');

module.exports = define('postcardNotificationSender', ({ awsService, config, constants: { POSTCARD_SERVICE }, logger }) => {
  const validateNotificationType = (notificationType) => {
    return Object.values(POSTCARD_SERVICE.NOTIFICATION_TYPES).includes(notificationType);
  };

  const publish = async (notificationType, message) => {
    if (!validateNotificationType(notificationType)) {
      logger.error(`invalid notificationType ${notificationType}`);
      throw new Error(`invalid notificationType ${notificationType}`);
    }
    const messages = [message];
    logger.info(`publishing postcard_notification event: ${JSON.stringify(messages)}`);
    await awsService.sendMessagesToQueue({ queueUrl: config.postcard.notificationSQSURL, messages });
  };
  return {
    publish,
  };
});
