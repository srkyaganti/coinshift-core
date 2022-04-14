const { define } = require('src/containerHelper');

module.exports = define('cronConfigDef', ({ networkTokenJobService, syncTokenPricesJob, transactionJob, accountJob }) => ({
  config: [
    {
      jobName: 'networkTokenJob',
      pattern: '* */30 * * * *',
      fn: async () => {
        networkTokenJobService.init();
      },
      isActive: true,
    },
    {
      jobName: 'networkTokenTopCoinsJob',
      pattern: '* */30 * * * *',
      fn: async () => {
        networkTokenJobService.initTopCoins();
      },
      isActive: false,
    },
    {
      jobName: 'syncTokenPricesJob',
      pattern: '* */10 * * * *',
      fn: async () => {
        syncTokenPricesJob.init();
      },
      isActive: false,
    },
    {
      jobName: 'accountJob',
      pattern: '* */2 * * * *',
      fn: async () => {
        accountJob.fetchAccountAddress();
      },
      isActive: false,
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
