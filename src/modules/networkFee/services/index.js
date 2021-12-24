const { define } = require('src/containerHelper');

module.exports = define(
  'networkFeeService',
  ({ CustomError, logger, cache, constants, evmNetworkFeeService }) => {
    const getNetworkFee = async ({ networkType, networkId }) => {
      const { networkTypes } = constants;

      switch (networkType) {
        case networkTypes.EVM:
          return {
            networkType,
            networkId,
            networkFee: await evmNetworkFeeService.getNetworkFee({ networkId }),
          };
        default:
          throw new Error('networkType is not supported');
      }
    };

    return {
      getNetworkFee,
    };
  }
);
