const { define } = require('src/containerHelper');

module.exports = define(
  'slackService',
  ({ config, logger, constants: { URLS }, httpClient }) => {
    const sendSlackNotification = async ({ msg, networkId }) => {
      const rpcUrl = `${URLS}/${config.NOTIFICATIONS[networkId]}`;
      const data = {
        text: `Environment is ${config.env} ${msg}`,
      };
      try {
        await httpClient.post(rpcUrl, data);
        logger.info(`Slack Notification sended successfully`);
      } catch (error) {
        logger.error(`Error while sending notification`, error);
        throw error;
      }
    };

    return {
      sendSlackNotification,
    };
  }
);
