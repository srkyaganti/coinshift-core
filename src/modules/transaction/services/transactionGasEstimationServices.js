const { define } = require('src/containerHelper');
const ethers = require('ethers');

module.exports = define('transactionGasEstimationService', ({ config, logger, web3, gnosisAssets }) => {
  const BASE_GAS = 75_000;

  const getGasEstimationViaNode = async ({ from, to, data, networkId }) => {
    const provider = new ethers.providers.JsonRpcProvider(config.networks[networkId].networkRpcUrl);
    return (await provider.estimateGas({ from, to, data })).toNumber();
  };

  const getEstimatedGas = async ({ operations, networkId, safeAddress, from, to, data }) => {
    try {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const contract = new web3RpcInstance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, safeAddress);
      const safeVersion = await contract.methods.VERSION().call();

      const estimatedGas = await getGasEstimationViaNode({ from: from ?? config.gasEstimation.walletAddress, to, data, networkId });
      return safeVersion === '1.3.0' ? Math.floor(estimatedGas * 1.2) : estimatedGas * 10;

    } catch (error) {
      logger.error(`Error estimating gas for transaction`, error);
    }

    const estimatedGasObject = config.networks[networkId].estimatedGas;
    const finalEstimatedGas = operations.reduce((initial, { type }) => initial + (estimatedGasObject[type.toUpperCase()] ?? 0), 0);
    const baseGas = estimatedGasObject.BASE_GAS ?? BASE_GAS;
    const finalGas = finalEstimatedGas + baseGas;
    if (!!safeAddress) {
      logger.info(`Final Gas estimation for ${safeAddress} with ${networkId} is ${finalGas}`);
    }
    return finalGas;
  };

  return {
    getEstimatedGas,
    getGasEstimationViaNode,
  };
});
