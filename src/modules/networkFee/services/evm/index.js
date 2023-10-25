const { define } = require('src/containerHelper');

module.exports = define(
  'evmNetworkFeeService',
  ({
    defaultEvmNetworkFeeService,
  }) => {
    const getNetworkFee = async ({ networkId }) => defaultEvmNetworkFeeService.getNetworkFee(networkId);

    return {
      getNetworkFee,
    };
  }
);
