const { getSnapShot } = require('../validators/schemas/snapshot');

const MODULE = 'SNAPSHOT';

module.exports = {
  get: { '/V1/snapshot': { schema: getSnapShot, module: MODULE, actionName: 'READ_SNAPSHOT' } },
};
