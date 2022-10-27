const { define } = require('src/containerHelper');

module.exports = define('polygonEvmNetworkFeeService', ({ defaultEvmNetworkFeeService }) => {
  const getNetworkFee = async () => defaultEvmNetworkFeeService.getNetworkFee(137);

  return {
    getNetworkFee,
  };
});
