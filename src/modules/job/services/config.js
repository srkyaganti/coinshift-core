const { define } = require('src/containerHelper');

module.exports = define('cronConfigDef', ({ networkTokenJobService, syncTokenPricesJob, accountJob }) => ({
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
      jobName: 'syncTokenPricesJob',
      pattern: '* */30 * * * *',
      fn: async () => {
        syncTokenPricesJob.init();
      },
      isActive: true,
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
