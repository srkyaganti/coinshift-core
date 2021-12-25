const { define } = require('src/containerHelper');

module.exports = define('optimismEvmNetworkFeeService', ({ defaultEvmNetworkFeeService }) => {
  const getNetworkFee = async () => await defaultEvmNetworkFeeService.getNetworkFee(10);

  return {
    getNetworkFee,
  };
});
