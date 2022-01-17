const { define } = require('src/containerHelper');

module.exports = define('snapshotConfig', ({ evmSnapShotService }) => ({
  config: {
    accounts: {
      fiatCurrency: 'USD',
      fnList: [
        {
          // add all config here
          networkType: 'evm',
          protocol: 'wallet',
          fn: async (data) => evmSnapShotService.getPointInTimeSnapshot(data),
          isActive: true,
        },
      ],
    },
  },
}));
