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
     defaultEvmNetworkFeeService
  }) => {
    const getNetworkFee = async ({ networkId }) => {
      switch (networkId) {
        case '1':
          return await ethereumEvmNetworkFeeService.getNetworkFee();
        case '4':
          return await rinkebyEvmNetworkFeeService.getNetworkFee();
        case '137':
          return await polygonEvmNetworkFeeService.getNetworkFee();
        case '56':
          return await bscEvmNetworkFeeService.getNetworkFee();
        case '43114':
          return await avalancheEvmNetworkFeeService.getNetworkFee();
        case '42161':
          return await arbitrumEvmNetworkFeeService.getNetworkFee();
        case '100':
          return await xDaiEvmNetworkFeeService.getNetworkFee();
        case '10':
          return await optimismEvmNetworkFeeService.getNetworkFee();
        default:
          return await defaultEvmNetworkFeeService.getNetworkFee(networkId);
      }
    };

    return {
      getNetworkFee,
    };
  }
);
