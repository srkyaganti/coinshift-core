const { define } = require('src/containerHelper');

module.exports = define('defaultEvmNetworkFeeService', ({web3, config, CustomError, constants: { INVALID_REQUEST }}) => {
  const getNetworkFee = async (networkId) => {
    try {
      if (!networkId) {
        throw new CustomError(
          INVALID_REQUEST.code,
          INVALID_REQUEST.status,
          'networkId is required'
        )
      }

      const rpcUrl = config.web3RpcUrl[networkId];
      if (!rpcUrl) {
        throw new CustomError(
          INVALID_REQUEST.code,
          INVALID_REQUEST.status,
          'invalid networkId'
        )
      }

      const web3 = web3.getRpcWeb3Instance(rpcUrl);

      const gasPrice = await web3.eth.getGasPrice();

      return {
        standard : gasPrice,
        fast : gasPrice,
        rapid : gasPrice,
      }
    } catch (error) {
      throw new Error(error);
    }
  };

  return {
    getNetworkFee,
  };
});
