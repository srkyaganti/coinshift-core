const { define } = require('src/containerHelper');

module.exports = define('arbitrumEvmNetworkFeeService', ({ defaultEvmNetworkFeeService }) => {
  const getNetworkFee = async () => await defaultEvmNetworkFeeService.getNetworkFee(42161);

  return {
    getNetworkFee,
  };
});
