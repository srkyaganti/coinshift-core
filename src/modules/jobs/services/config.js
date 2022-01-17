const { define } = require('src/containerHelper');

module.exports = define(
  'cronConfigDef',
  ({ networkTokenJobService, syncTokenPricesJob }) => ({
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
    ],
  })
);
