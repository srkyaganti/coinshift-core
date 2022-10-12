const { sync } = require('../validators/schemas/migration');

const MODULE = 'MIGRATION';

module.exports = {
  get: {
    '/V1/migration/eligible': { module: MODULE, actionName: 'CHECK_ELIGIBILTY' },
  },
  post: {
    '/V1/migration/sync': { schema: sync, module: MODULE, actionName: 'SYNC_V1_DATA' },
  },
};
