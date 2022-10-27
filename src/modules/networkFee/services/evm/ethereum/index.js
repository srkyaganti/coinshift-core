const { define } = require('src/containerHelper');

module.exports = define('ethereumEvmNetworkFeeService', ({ defaultEvmNetworkFeeService }) => {
  const getNetworkFee = async () => defaultEvmNetworkFeeService.getNetworkFee(1);

  return {
    getNetworkFee,
  };
});
