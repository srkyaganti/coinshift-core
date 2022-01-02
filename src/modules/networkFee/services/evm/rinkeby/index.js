const { define } = require('src/containerHelper');

module.exports = define(
  'rinkebyEvmNetworkFeeService',
  ({ defaultEvmNetworkFeeService }) => {
    const getNetworkFee = () => defaultEvmNetworkFeeService.getNetworkFee(4);

    return {
      getNetworkFee,
    };
  }
);
