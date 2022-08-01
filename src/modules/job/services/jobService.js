const { define } = require('src/containerHelper');
// eslint-disable-next-line prefer-destructuring
const CronJob = require('cron').CronJob;
const httpContext = require('express-http-context');

const allCronJobs = {};

module.exports = define('cronService', ({ cls, config, logger, lock, utils, cronConfigDef, constants: { environments } }) => {
  const runJobs = async () => {
    for (const cronConfig of cronConfigDef.config) {
      const jobLock = await lock.constructRedisLock();
      try {
        if (!cronConfig.isActive || (config.env === environments.LOCAL && !cronConfig.isLocalActive)) {
          continue;
        }
        if (allCronJobs[cronConfig.jobName]?.job?.running) {
          logger.info(`Job ${cronConfig.jobName} is running with pattern ${cronConfig.pattern}`);
          continue;
        }
        if (allCronJobs[cronConfig.jobName]) {
          logger.info(`Job ${cronConfig.jobName} deleted`);
          allCronJobs[cronConfig.jobName].job.stop();
          delete allCronJobs[cronConfig.jobName];
        }
        httpContext.middleware(null, null, async () => {
          await lock.lockResource(jobLock, cronConfig.jobName, 5000).catch(() => {});
          cls.setJob({ jobId: utils.getUUID(), jobName: cronConfig.jobName });
          const job = new CronJob(cronConfig.pattern, cronConfig.fn);
          logger.info(`Running Job ${cronConfig.jobName} with pattern ${cronConfig.pattern}`);
          allCronJobs[cronConfig.jobName] = { cronConfig, job };
          allCronJobs[cronConfig.jobName].job.start();
        });
      } catch (error) {
        logger.error(`Error in running Job ${cronConfig.jobName} with pattern ${cronConfig.pattern}`, error);
      }
    }
  };

  const runJobsOnBootUp = async () => {
    for (const cronConfig of cronConfigDef.config) {
      const redisLock = await lock.constructRedisLock();
      try {
        if (!cronConfig.isActive || (config.env === environments.LOCAL && !cronConfig.isLocalActive)) {
          continue;
        }
        httpContext.middleware(null, null, async () => {
          await lock.lockResource(redisLock, cronConfig.jobName, 1000 * 10).catch(() => {});
          cls.setJob({ jobId: utils.getUUID(), jobName: cronConfig.jobName });
          cronConfig.fn();
          logger.info(`Running Job On Boot Up ${cronConfig.jobName}`);
        });
      } catch (error) {
        logger.error(`Error in running Boot Job ${cronConfig.jobName}`, error);
      }
    }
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
