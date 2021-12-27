const { define } = require('src/containerHelper');

module.exports = define(
  'cronConfigDef',
  ({ networkTokenJobService, logger }) => {
    return {
      config: [
        {
          jobName: 'test',
          pattern: '0 */2 * * * *',
          fn: async () => {
            setTimeout(() => logger.info('hie'), 1000);
          },
          isActive: 1,
        },
        {
          jobName: 'networkTokenJob',
          pattern: '0 */2 * * * *',
          fn: async () => {
            networkTokenJobService.init();
          },
          isActive: 1,
        },
      ],
    };
  }
);
