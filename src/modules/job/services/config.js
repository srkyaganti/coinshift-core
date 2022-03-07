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
      pattern: '* */30 * * * *',
      fn: async () => {
        syncTokenPricesJob.init();
      },
      isActive: false,
    },
    {
      jobName: 'accountJob',
      pattern: '* */30 * * * *',
      fn: async () => {
        accountJob.init();
      },
      isActive: true,
    },
  ],
}));
