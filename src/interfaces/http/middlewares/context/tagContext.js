const { createTags, createTag, assignTag, getTags, removeTag, updateTag, listTags } = require('../validators/schemas/tag');

const MODULE = 'TAG';

module.exports = {
  post: {
    '/V1/tags/bulk': { schema: createTags, module: MODULE, actionName: 'BULK_INSERT_TAGS', description: 'Bulk upload tags' },
    '/V1/tags': { schema: createTag, module: MODULE, actionName: 'INSERT_TAG', description: 'Upload Tag' },
    '/V1/tags/entity/assign': { schema: assignTag, module: MODULE, actionName: 'ASSIGN_TAG', description: 'Assign tag to user' },
  },
  get: {
    '/V1/tags': { module: MODULE, schema: getTags, actionName: 'LIST_TAGS', description: 'List all tags of given organisation' },
    '/V1/tags/list': { module: MODULE, schema: listTags, actionName: 'LIST_LABELS', description: 'List all tags of given organisation' },
  },
  delete: {
    '/V1/tags/entity/remove': { schema: removeTag, module: MODULE, actionName: 'REMOVE_TAG', description: 'remove tags to user' },
  },
  put: {
    '/V1/tags/:tagId': { schema: updateTag, module: MODULE, actionName: 'UPDATE_TAG', description: 'Update Tag' },
  },
};
