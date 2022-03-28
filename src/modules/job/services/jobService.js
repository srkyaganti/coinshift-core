const { define } = require('src/containerHelper');
// eslint-disable-next-line prefer-destructuring
const CronJob = require('cron').CronJob;

const allCronJobs = {};

module.exports = define('cronService', ({ config, logger, lock, utils, cronConfigDef }) => {
  const runJobs = async () => {
    for (const cronConfig of cronConfigDef.config) {
      const jobLock = await lock.constructRedisLock();
      try {
        if (!cronConfig.isActive) {
          continue;
        }
        if (allCronJobs[cronConfig.jobName]?.job?.running) {
          continue;
        }
        if (allCronJobs[cronConfig.jobName]) {
          logger.info(`Job ${cronConfig.jobName} deleted`);
          allCronJobs[cronConfig.jobName].job.stop();
          delete allCronJobs[cronConfig.jobName];
        }
        const job = new CronJob(cronConfig.pattern, cronConfig.fn);
        logger.info(`Running Job ${cronConfig.jobName} with pattern ${cronConfig.pattern}`);
        allCronJobs[cronConfig.jobName] = { cronConfig, job };
        await lock.lockResource(jobLock, cronConfig.jobName, 5000);
        allCronJobs[cronConfig.jobName].job.start();
      } catch (error) {
        if (error.constructor.name === 'ExecutionError') {
          continue;
        }
        logger.error(`Error in running Job ${cronConfig.jobName} with pattern ${cronConfig.pattern}`, error);
      }
    }
  };

  const runJobsOnBootUp = async () => {
    const promises = [];
    for (const cronConfig of cronConfigDef.config) {
      const redisLock = await lock.constructRedisLock();
      try {
        if (!cronConfig.isActive) {
          continue;
        }
        await lock.lockResource(redisLock, cronConfig.jobName, 1000 * 10);
        promises.push(cronConfig.fn());
        logger.info(`Running Job On Boot Up ${cronConfig.jobName}`);
      } catch (error) {
        if (error.constructor.name === 'ExecutionError') {
          continue;
        }
        logger.error(`Error in running Boot Job ${cronConfig.jobName}`, error);
      }
    }
    await utils.handlePromiseConcurrency(20, promises);
  };

  const initJob = async () => {
    if (config.isCronEnabled && config.isCronEnabled === 'true') {
      logger.info('Job Runner started successfully');
      const job = new CronJob('0 * * * * *', async () => {
        await runJobs(allCronJobs);
      });
      job.start();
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
