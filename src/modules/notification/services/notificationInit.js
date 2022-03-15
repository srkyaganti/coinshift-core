import { define } from '../../../containerHelper';

module.exports = define('notificationInitService', ({ logger, httpClient, config }) => {
  const APPLICATION_JSON_HEADERS = { accept: 'application/json' };
  const TIMEOUT = 5000;
  const init = async () => {
    logger.info(`Notification init service reached`);
    try {
      const response = await httpClient.get({
        url: config.WSServerHealthCheckUrl,
        headers: APPLICATION_JSON_HEADERS,
        options: { timeout: TIMEOUT },
      });
      if (response.status !== 200) {
        logger.error(`serverless server is down`);
      }
    } catch (err) {
      logger.error(`serverless server is down ${err.stack}`);
    }
  };

  return {
    init,
  };
});
