const { networkTypes, networkIds } = require('./supportedNetworks');

const GNOSIS_V_1_3_0 = 'GNOSISV1.3.0';

const platforms = {
  [networkTypes.EVM]: {
    1: {
      GNOSIS_V_1_3_0,
      default: GNOSIS_V_1_3_0,
    },
    4: {
      GNOSIS_V_1_3_0,
      default: GNOSIS_V_1_3_0,
    },
  },
};

module.exports = {
  platforms,
};
