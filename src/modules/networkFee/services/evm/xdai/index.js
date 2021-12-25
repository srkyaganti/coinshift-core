const { define } = require('src/containerHelper');

module.exports = define('xDaiEvmNetworkFeeService', ({ defaultEvmNetworkFeeService }) => {
  const getNetworkFee = async () => await defaultEvmNetworkFeeService.getNetworkFee(100);

  return {
    getNetworkFee,
  };
});
