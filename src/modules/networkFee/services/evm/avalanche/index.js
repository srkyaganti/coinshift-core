const { define } = require('src/containerHelper');

module.exports = define('avalancheEvmNetworkFeeService', ({ defaultEvmNetworkFeeService }) => {
  const getNetworkFee = async () => defaultEvmNetworkFeeService.getNetworkFee(43114);

  return {
    getNetworkFee,
  };
});
