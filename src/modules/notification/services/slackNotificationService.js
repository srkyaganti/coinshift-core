const { define } = require('src/containerHelper');

module.exports = define('slackNotificationService', ({ config, logger, constants: { URLS, notifications }, httpClient, notificationLogService }) => {
  const sendNotification = async ({ msg, notificationData }) => {
    logger.info(`URLS.SLACK - ${URLS.SLACK.URL}`);
    try {
      const msgObj = JSON.stringify(msg, null, 2);
      const text = '```' + msgObj + '```';
      const payload = {
        channel: config.NOTIFICATIONS.SLACK_CHANNEL[config.env],
        blocks: [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `*Environment is ${config.env}*`,
            },
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `*Event:-* _${msg.event}_`,
            },
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `*Description:-* _${msg.description}_`,
            },
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: text,
            },
          },
        ],
      };

      const SLACK_BOT_TOKEN = config.NOTIFICATIONS.SLACK[config.env];
      const result = await httpClient.post({
        url: URLS.SLACK.URL,
        data: payload,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SLACK_BOT_TOKEN}`,
        },
      });
      let updatedNotificationLogData = {};
      if (notificationData && notificationData.notificationTrackingId) {
        updatedNotificationLogData.status = notifications.NOTIFICATION_STATUS.SENT;
        notificationLogService.createOrUpdateNotificationLog(updatedNotificationLogData, notificationData.notificationTrackingId);
      }
      logger.info(`Slack Notification sended successfully`);
    } catch (error) {
      logger.error(`Error while sending notification`, error);
      throw error;
    }
  };

  return {
    sendNotification,
  };
});
