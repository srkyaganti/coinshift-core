const { decodeRequest, decodeEnrichRequest } = require('../validators/schemas/enrichment');

const MODULE = 'ENRICHMENT';

module.exports = {
  post: {
    '/V1/enrichment/decode': {
      module: MODULE,
      schema: decodeRequest,
      actionName: 'DECODE_TRANSACTION',
      description: 'Decode Transaction',
    },

    '/V1/enrichment/decode-enrich': {
      module: MODULE,
      schema: decodeEnrichRequest,
      actionName: 'DECODE_ENRICH_TRANSACTION',
      description: 'Decode and Enrich Transaction',
    },
  },

  get: {},
};
