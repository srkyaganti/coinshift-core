const { define } = require('src/containerHelper');

module.exports = define(
  'cronConfigDef',
  ({ networkTokenJobService, syncTokenPricesJob, superTokenSyncJobService, gelatoBotService, migrationJobService, config: { cronConfig } }) => ({
    config: [
      {
        jobName: 'networkTokenJob',
        pattern: cronConfig.networkTokenJob,
        fn: async () => networkTokenJobService.init(),
        isLocalActive: true,
        isActive: true,
      },
      {
        jobName: 'networkTokenTopCoinsJob',
        pattern: cronConfig.networkTokenTopCoinsJob,
        fn: async () => networkTokenJobService.initTopCoins(),
        isLocalActive: true,
        isActive: true,
      },
      {
        jobName: 'syncTokenPricesJob',
        pattern: cronConfig.syncTokenPricesJob,
        fn: async () => syncTokenPricesJob.init(),
        isLocalActive: true,
        isActive: true,
      },
      {
        jobName: 'superTokenJob',
        pattern: cronConfig.superTokenJob,
        fn: async () => superTokenSyncJobService.sync(),
        isLocalActive: true,
        isActive: true,
      },
      {
        jobName: 'gelatoBotJob',
        pattern: cronConfig.gelatoBotJob,
        fn: async () => gelatoBotService.init(),
        isLocalActive: false,
        isActive: true,
      },
      {
        jobName: 'v1MigrationJob',
        pattern: cronConfig.v1MigrationJob,
        fn: async () => migrationJobService.runV1FailureMigrations(),
        isLocalActive: false,
        isActive: true,
      },
    ],
  })
);
