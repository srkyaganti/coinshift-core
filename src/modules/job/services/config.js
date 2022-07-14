const { define } = require('src/containerHelper');

module.exports = define('cronConfigDef', ({ networkTokenJobService, syncTokenPricesJob, transactionJob }) => ({
  config: [
    {
      jobName: 'networkTokenJob',
      pattern: '* */60 * * * *',
      fn: async () => {
        networkTokenJobService.init();
      },
      isActive: true,
    },
    {
      jobName: 'networkTokenTopCoinsJob',
      pattern: '* */20 * * * *',
      fn: async () => {
        networkTokenJobService.initTopCoins();
      },
      isActive: true,
    },
    {
      jobName: 'syncTokenPricesJob',
      pattern: '* */10 * * * *',
      fn: async () => {
        syncTokenPricesJob.init();
      },
      isActive: true,
    },
    {
      jobName: 'syncPastTransactions',
      pattern: '* */30 * * * *',
      fn: async () => {
        transactionJob.pullPastTransactions();
      },
      isActive: true,
    },
    {
      jobName: 'transactionJob',
      pattern: '* */2 * * * *',
      fn: async () => {
        transactionJob.updateStaleTransactions();
      },
      isActive: false,
    },
  ],
}));
