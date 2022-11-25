const { define } = require('src/containerHelper');

module.exports = define('evmOperationEncodingWalletConnectPersonalSign', ({ web3, gnosisAssets, config }) => {
  const encode = async (operation, networkId, safeAddress) => {
    const { data } = operation;
    const numberNetworkId = parseInt(networkId, 10);
    const signLibAddress = config.networks[numberNetworkId].signMessageLibContract;
    const { networkRpcUrl } = config.networks[numberNetworkId];
    const web3Instance = web3.getRpcWeb3Instance(networkRpcUrl);

    const contract = new web3Instance.eth.Contract(gnosisAssets.signMessageLib, safeAddress);

    return { operation: 1, to: signLibAddress, value: 0, data: contract.methods.signMessage(data).encodeABI() };
  };

  return { encode };
});
