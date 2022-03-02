const { createTags, assignTag, getTags } = require('../validators/schemas/tag');

const MODULE = 'TAG';

module.exports = {
  post: {
    '/V1/tags/bulk': { schema: createTags, module: MODULE, actionName: 'BULK_INSERT_TAGS', description: 'Bulk upload tags' },
    '/V1/tags/entity/assign': { schema: assignTag, module: MODULE, actionName: 'ASSIGN_TAG', description: 'Assign tag to user' },
  },
  get: {
    '/V1/tags': { module: MODULE, schema: getTags, actionName: 'LIST_TAGS', description: 'List all tags of given organisation' },
  },
};
