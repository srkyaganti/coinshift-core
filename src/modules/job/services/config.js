const { define } = require('src/containerHelper');

module.exports = define(
  'cronConfigDef',
  ({
    constants: { TRANSACTION },
    networkTokenJobService,
    syncTokenPricesJob,
    transactionJob,
    superTokenSyncJobService,
    gelatoBotService,
    migrationJobService,
  }) => ({
    config: [
      {
        jobName: 'networkTokenJob',
        pattern: '* */60 * * * *',
        fn: async () => networkTokenJobService.init(),
        isLocalActive: false,
        isActive: false,
      },
      {
        jobName: 'networkTokenTopCoinsJob',
        pattern: '* */60 * * * *',
        fn: async () => networkTokenJobService.initTopCoins(),
        isLocalActive: false,
        isActive: false,
      },
      {
        jobName: 'syncTokenPricesJob',
        pattern: '* */15 * * * *',
        fn: async () => syncTokenPricesJob.init(),
        isLocalActive: false,
        isActive: true,
      },
      {
        jobName: 'syncPastTransactions',
        pattern: '* */45 * * * *',
        fn: async () => transactionJob.pullPastTransactions(TRANSACTION.ORIGIN.ZAPPER),
        isLocalActive: false,
        isActive: true,
      },
      {
        jobName: 'syncSuperfluidPastTransactions',
        pattern: '* */5 * * * *',
        fn: async () => transactionJob.pullPastTransactions(TRANSACTION.ORIGIN.SUPERFLUID),
        isLocalActive: false,
        isActive: true,
      },
      {
        jobName: 'superTokenJob',
        pattern: '* 0 * * * *',
        fn: async () => superTokenSyncJobService.sync(),
        isLocalActive: false,
        isActive: true,
      },
      {
        jobName: 'gelatoBotJob',
        pattern: '* */5 * * * *',
        fn: async () => gelatoBotService.init(),
        isLocalActive: false,
        isActive: true,
      },
      {
        jobName: 'v1MigrationJob',
        pattern: '* */30 * * * *',
        fn: async () => migrationJobService.runV1FailureMigrations(),
        isLocalActive: true,
        isActive: true,
      },
    ],
  })
);
