const { define } = require('src/containerHelper');

module.exports = define(
  'evmNetworkFeeService',
  ({
    ethereumEvmNetworkFeeService,
    rinkebyEvmNetworkFeeService,
    polygonEvmNetworkFeeService,
    bscEvmNetworkFeeService,
    avalancheEvmNetworkFeeService,
    arbitrumEvmNetworkFeeService,
    xDaiEvmNetworkFeeService,
    optimismEvmNetworkFeeService,
    defaultEvmNetworkFeeService,
  }) => {
    const getNetworkFee = async ({ networkId }) => {
      switch (networkId) {
        case '1':
          return ethereumEvmNetworkFeeService.getNetworkFee();
        case '4':
          return rinkebyEvmNetworkFeeService.getNetworkFee();
        case '137':
          return polygonEvmNetworkFeeService.getNetworkFee();
        case '56':
          return bscEvmNetworkFeeService.getNetworkFee();
        case '43114':
          return avalancheEvmNetworkFeeService.getNetworkFee();
        case '42161':
          return arbitrumEvmNetworkFeeService.getNetworkFee();
        case '100':
          return xDaiEvmNetworkFeeService.getNetworkFee();
        case '10':
          return optimismEvmNetworkFeeService.getNetworkFee();
        default:
          return defaultEvmNetworkFeeService.getNetworkFee(networkId);
      }
    };

    return {
      getNetworkFee,
    };
  }
);
