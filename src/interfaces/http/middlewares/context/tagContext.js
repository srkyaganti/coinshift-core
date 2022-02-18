const { createTags, assignTag } = require('../validators/schemas/tag');

const MODULE = 'TAGS';

module.exports = {
  post: {
    '/V1/tags/bulk': { schema: createTags, module: MODULE, actionName: 'BULK_INSERT_TAGS' },
    '/V1/tags/entity/assign': { schema: assignTag, module: MODULE, actionName: 'ASSIGN_TAG' },
  },
  get: {
    '/V1/tags': { module: MODULE, actionName: 'LIST_TAGS' },
  },
};
