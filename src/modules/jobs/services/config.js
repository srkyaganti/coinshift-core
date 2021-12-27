const { define } = require('src/containerHelper');

module.exports = define('cronConfigDef', ({ networkTokenJobService }) => ({
  config: [
    {
      jobName: 'networkTokenJob',
      pattern: '0 0 0 * * *',
      fn: async () => {
        networkTokenJobService.init();
      },
      isActive: 0,
    },
  ],
}));
