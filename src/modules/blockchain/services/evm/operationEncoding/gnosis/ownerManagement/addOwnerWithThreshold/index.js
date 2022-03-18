const { define } = require('src/containerHelper');

module.exports = define('emvOperationEncodingGnosisAddOwnerWithThreshold', ({ web3: { web3 }, gnosisAssets, config }) => {
  const encode = async (operation, networkId, safeAddress) => {
    const { owner, threshold } = operation;
    const numberNetworkId = parseInt(networkId, 10);

    const web3Instance = web3.getRpcWeb3Instance(config.networks[numberNetworkId].networkRpcUrl);

    const { abi } = gnosisAssets.latest.gnosisSafe;
    const contract = new web3Instance.eth.Contract(abi, safeAddress);

    const existingThreshold = await contract.methods.threshold().call();

    return {
      operation: 0,
      to: safeAddress,
      value: 0,
      data: contract.methods.addOwnerWithThreshold(owner, threshold ?? existingThreshold).encodeABI(),
    };
  };

  return { encode };
});
