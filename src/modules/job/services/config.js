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
    gnosisApiTransactionsSyncService,
    gnosisOnchainSyncService,
    migrationJobService,
    config: { cronConfig },
  }) => ({
    config: [
      {
        jobName: 'networkTokenJob',
        pattern: cronConfig.networkTokenJob,
        fn: async () => networkTokenJobService.init(),
        isLocalActive: false,
        isActive: false,
      },
      {
        jobName: 'networkTokenTopCoinsJob',
        pattern: cronConfig.networkTokenTopCoinsJob,
        fn: async () => networkTokenJobService.initTopCoins(),
        isLocalActive: false,
        isActive: false,
      },
      {
        jobName: 'syncTokenPricesJob',
        pattern: cronConfig.syncTokenPricesJob,
        fn: async () => syncTokenPricesJob.init(),
        isLocalActive: false,
        isActive: true,
      },
      {
        jobName: 'syncPastTransactions',
        pattern: cronConfig.syncPastTransactions,
        fn: async () => transactionJob.pullPastTransactions(TRANSACTION.ORIGIN.ZAPPER),
        isLocalActive: false,
        isActive: true,
      },
      {
        jobName: 'syncSuperfluidPastTransactions',
        pattern: cronConfig.syncSuperfluidPastTransactions,
        fn: async () => transactionJob.pullPastTransactions(TRANSACTION.ORIGIN.SUPERFLUID),
        isLocalActive: false,
        isActive: true,
      },
      {
        jobName: 'superTokenJob',
        pattern: cronConfig.superTokenJob,
        fn: async () => superTokenSyncJobService.sync(),
        isLocalActive: false,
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
        jobName: 'gnosisApiSyncJob',
        pattern: cronConfig.gnosisApiSyncJob,
        fn: async () => gnosisApiTransactionsSyncService.syncTransactions(),
        isLocalActive: false,
        isActive: true,
      },
      {
        jobName: 'gnosisOnchainSyncPastTransactions',
        pattern: cronConfig.gnosisOnchainSyncPastTransactions,
        fn: async () => gnosisOnchainSyncService.syncPastTransactions(),
        isLocalActive: true,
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
