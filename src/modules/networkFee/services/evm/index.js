const { define } = require('src/containerHelper');

module.exports = define(
  'evmNetworkFeeService',
  ({
    ethereumEvmNetworkFeeService,
    rinkebyEvmNetworkFeeService,
    polygonEvmNetworkFeeService,
  }) => {
    const getNetworkFee = async ({ networkId }) => {
      switch (networkId) {
        case '1':
          return await ethereumEvmNetworkFeeService.getNetworkFee();
        case '4':
          return await rinkebyEvmNetworkFeeService.getNetworkFee();
        case '137':
          return await polygonEvmNetworkFeeService.getNetworkFee();
        default:
          throw new Error('networkId is not supported');
      }
    };

    return {
      getNetworkFee,
    };
  }
);
