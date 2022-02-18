const { define } = require('src/containerHelper');

module.exports = define('gnosisService', ({ config, gnosisAssets, web3 }) => {
  const createSafe = async ({ threshold: stringThreshold = '1', networkId: stringNetworkId, ownerAddresses }) => {
    const networkId = parseInt(stringNetworkId, 10);
    const threshold = parseInt(stringThreshold, 10);

    const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

    const web3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

    const gnosisSafeL2ContractAddress = gnosisAssets.latest.gnosisSafeL2.networkAddresses[stringNetworkId];
    const gnosisSafeL2Abi = gnosisAssets.latest.gnosisSafeL2.abi;
    const gnosisSafeL2MasterContract = new web3Instance.eth.Contract(gnosisSafeL2Abi, gnosisSafeL2ContractAddress);

    const proxyFactoryContractAddress = gnosisAssets.latest.proxyFactory.networkAddresses[stringNetworkId];
    const proxyFactoryAbi = gnosisAssets.latest.proxyFactory.abi;
    const proxyFactoryContract = new web3Instance.eth.Contract(proxyFactoryAbi, proxyFactoryContractAddress);

    const creationData = gnosisSafeL2MasterContract.methods
      .setup(ownerAddresses, threshold, ZERO_ADDRESS, ZERO_ADDRESS, ZERO_ADDRESS, ZERO_ADDRESS, 0, ZERO_ADDRESS)
      .encodeABI();

    const gasLimit = await proxyFactoryContract.methods.createProxy(gnosisSafeL2ContractAddress, creationData).estimateGas();

    const calldata = proxyFactoryContract.methods.createProxy(gnosisSafeL2ContractAddress, creationData).encodeABI();

    return {
      networkId,
      calldata,
      gasLimit,
      to: proxyFactoryContractAddress,
    };
  };

  const constructTransactionCallData = async ({ operations = [] }) => {};

  return {
    createSafe,
    constructTransactionCallData,
  };
});
