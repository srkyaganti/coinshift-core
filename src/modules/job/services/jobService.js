const { define } = require('src/containerHelper');
// eslint-disable-next-line prefer-destructuring
const CronJob = require('cron').CronJob;

module.exports = define('cronService', ({ config, logger, cronConfigDef, constants: { environments } }) => {
  const runJobsOnBootUp = async () => {
    for (const { fn, isActive, isLocalActive, jobName } of cronConfigDef.config) {
      try {
        if (!isActive || (config.env === environments.LOCAL && !isLocalActive)) {
          continue;
        }
        fn();
      } catch (error) {
        logger.error(`Error in running Boot Job ${jobName}`, error);
      }
    }
  };

  const initJob = async () => {
    if (config.isCronEnabled && config.isCronEnabled === 'false') {
      return;
    }

    for (const cronConfig of cronConfigDef.config) {
      try {
        if (!cronConfig.isActive || (config.env === environments.LOCAL && !cronConfig.isLocalActive)) {
          continue;
        }

        const job = new CronJob(cronConfig.pattern, cronConfig.fn);
        job.start();
        logger.info(`Job ${cronConfig.jobName} with pattern ${cronConfig.pattern} started successfully`);
      } catch (error) {
        logger.error(`Error in running Job ${cronConfig.jobName} with pattern ${cronConfig.pattern}`, error);
      }
    }
  };

  const initOnBootUp = async () => {
    if (config.runJobsOnBootUp && config.runJobsOnBootUp === 'true') {
      logger.info('Job On BootUp started running successfully');
      await runJobsOnBootUp();
    }
  };

  const init = async () => {
    await initJob();
    await initOnBootUp();
  };

  return {
    init,
  };
});
