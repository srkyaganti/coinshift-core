const { create: createLabel, update: updateLabel } = require('../validators/schemas/labels');

const MODULE = 'LABELS';

module.exports = {
  post: {
    '/V1/labels': { schema: createLabel, module: MODULE, actionName: 'ADD_LABEL' },
  },
  get: {},
  put: {
    '/V1/labels': { schema: updateLabel, module: MODULE, actionName: 'UPDATE_LABEL' },
  },
};
