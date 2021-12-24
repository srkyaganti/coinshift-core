const { define } = require('src/containerHelper');
const CronJob = require('cron').CronJob;
const cronConfigs = require('./config');

module.exports = define('cronService', ({ config, logger }) => {
  const init = async () => {
    // import all crons here.
    if (config.isCronEnabled && config.isCronEnabled === 'true') {
      const allCronJobs = {};
      logger.info('All Jobs started');
      const appCron = new CronJob('0 */2 * * * *', async () => {
        await runJobs(allCronJobs);
      });
      appCron.start();
    }
  };

  const runJobs = async (allCronJobs) => {
    for (const cronConfig of cronConfigs) {
      if (!cronConfig.isActive) {
        continue;
      }
      if (allCronJobs[cronConfig.jobName]) {
        logger.info(`Job ${cronConfig.jobName} deleted`);
        allCronJobs[cronConfig.jobName].job.stop();
        delete allCronJobs[cronConfig.jobName];
      }
      if (allCronJobs[cronConfig.jobName]?.job?.running) {
        continue;
      }
      const job = new CronJob(cronConfig.pattern, cronConfig.fn());
      logger.info(`Running Job ${cronConfig.jobName}`);
      allCronJobs[cronConfig.jobName] = { cronConfig, job };
      job.start();
    }
  };

  return {
    init,
  };
});
