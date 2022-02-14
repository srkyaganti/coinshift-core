const { createTags } = require('../validators/schemas/tag');

const MODULE = 'TAGS';

module.exports = {
  post: {
    '/V1/tags/bulk': { schema: createTags, module: MODULE, actionName: 'BULK_INSERT_TAGS' },
  },
  get: {
    '/V1/tags': { module: MODULE, actionName: 'LIST_TAGS' },
  },
};
