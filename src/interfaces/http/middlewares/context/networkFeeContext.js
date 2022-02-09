const { networkFee } = require('../validators/schemas/networkFee');

const MODULE = 'NETWORK_FEE';

module.exports = {
  get: {
    '/V1/networkFee': { schema: networkFee, module: MODULE, actionName: 'GET_NETWORK_FEE' },
  },
};
