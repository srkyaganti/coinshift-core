const { define } = require('src/containerHelper');

module.exports = define(
  'cronConfigDef',
  ({ networkTokenJobService, syncTokenPricesJob }) => ({
    config: [
      {
        jobName: 'networkTokenJob',
        pattern: '00 00 00 * * *',
        fn: () => {
          networkTokenJobService.init();
        },
        isActive: false,
      },
      {
        jobName: 'syncTokenPricesJob',
        pattern: '* */30 * * * *',
        fn: () => {
          syncTokenPricesJob.init();
        },
        isActive: true,
      },
    ],
  })
);
