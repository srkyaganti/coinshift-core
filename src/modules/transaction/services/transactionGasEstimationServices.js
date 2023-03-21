const { define } = require('src/containerHelper');
const ethers = require('ethers');

module.exports = define('transactionGasEstimationService', ({ config, logger, web3, gnosisAssets }) => {
  const getGasEstimationViaNode = async ({ from, to, data, networkId }) => {
    const provider = new ethers.providers.JsonRpcProvider(config.networks[networkId].networkRpcUrl);
    return (await provider.estimateGas({ from, to, data })).toNumber();
  };

  const getEstimatedGas = async ({ networkId, safeAddress, from, to, data }) => {
    try {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const contract = new web3RpcInstance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, safeAddress);
      const safeVersion = await contract.methods.VERSION().call();

      const estimatedGas = await getGasEstimationViaNode({ from: from ?? config.gasEstimation.walletAddress, to, data, networkId });
      return safeVersion === '1.3.0' ? Math.floor(estimatedGas * 1.2) : estimatedGas * 10;
    } catch (error) {
      logger.error(`Error estimating gas for transaction`, error);
      throw new Error(`Error estimating gas: ${error.message}`);
    }
  };

  return {
    getEstimatedGas,
  };
});
