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
        isActive: false,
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
