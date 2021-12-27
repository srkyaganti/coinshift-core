const { define } = require('src/containerHelper');

module.exports = define('cronConfigDef', ({ networkTokenJobService }) => ({
  config: [
    {
      jobName: 'networkTokenJob',
      pattern: '00 00 00 * * *',
      fn: () => {
        networkTokenJobService.init();
      },
      isActive: 1,
    },
  ],
}));
