const { define } = require('src/containerHelper');

module.exports = define('cronConfigDef', ({ networkTokenJobService, syncTokenPricesJob, accountJob }) => ({
  config: [
    {
      jobName: 'networkTokenJob',
      pattern: '* */30 * * * *',
      fn: async () => {
        networkTokenJobService.init();
      },
      isActive: false,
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
      jobName: 'accountJob',
      pattern: '* */2 * * * *',
      fn: async () => {
        accountJob.fetchAccountAddress();
      },
      isActive: false,
    },
    // {
    //   jobName: 'accountJob',
    //   pattern: '* */2 * * * *',
    //   fn: async () => {
    //     accountJob.syncAccountTokenBalance();
    //   },
    //   isActive: true,
    // },
  ],
}));
