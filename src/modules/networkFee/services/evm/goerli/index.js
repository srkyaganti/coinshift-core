const { define } = require('src/containerHelper');

module.exports = define('goerliEvmNetworkFeeService', ({ defaultEvmNetworkFeeService }) => {
  const getNetworkFee = () => defaultEvmNetworkFeeService.getNetworkFee(5);

  return {
    getNetworkFee,
  };
});
