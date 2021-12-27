const { define } = require('src/containerHelper');
const CronJob = require('cron').CronJob;

module.exports = define('cronService', ({ config, logger, cronConfigDef }) => {
  const init = async () => {
    // import all crons here.
    if (config.isCronEnabled && config.isCronEnabled === 'true') {
      const allCronJobs = {};
      logger.info('Job Runner started successfully');
      const appCron = new CronJob('0 */2 * * * *', async () => {
        await runJobs(allCronJobs);
      });
      appCron.start();
    }
  };

  const runJobs = async (allCronJobs) => {
    for (const cronConfig of cronConfigDef.config) {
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
