const { create: createLabel, update: updateLabel } = require('../validators/schemas/labels');

const MODULE = 'LABELS';

module.exports = {
  post: {
    '/V1/labels': { schema: createLabel, module: MODULE, actionName: 'ADD_LABEL' },
  },
  get: {
    '/V1/labels': { module: MODULE, actionName: 'LIST_LABEL' },
    '/V1/labels/:id': { module: MODULE, actionName: 'READ_LABEL' },
  },
  put: {
    '/V1/labels': { schema: updateLabel, module: MODULE, actionName: 'UPDATE_LABEL' },
  },
};
