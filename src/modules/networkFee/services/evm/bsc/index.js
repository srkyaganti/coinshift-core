const { define } = require('src/containerHelper');

module.exports = define('bscEvmNetworkFeeService', ({ defaultEvmNetworkFeeService }) => {
  const getNetworkFee = async () => await defaultEvmNetworkFeeService.getNetworkFee(56);

  return {
    getNetworkFee,
  };
});
