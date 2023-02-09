const { define } = require('src/containerHelper');
const { MultiCall } = require('eth-multicall');

module.exports = define('gnosisUtils', ({ web3, config }) => {
  const nonceAbi = [
    { inputs: [], name: 'nonce', outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  ];

  const _getRequest = ({ safeAddress, networkId, web3RpcInstance }) => {
    const gnosisContract = new web3RpcInstance.eth.Contract(nonceAbi, safeAddress);

    return {
      safeAddress,
      networkId,
      nonce: gnosisContract.methods.nonce(),
    };
  };

  const _parseResponse = ({ multiCallResponse }) => {
    const result = {};

    multiCallResponse.flat(2).forEach(({ safeAddress, networkId, nonce }) => {
      if (result[networkId]) {
        result[networkId] = {};
      }

      result[networkId][safeAddress] = nonce;
    });

    return result;
  };

  // This method is dangerous to run with a lot of requests
  // since it will make a lot of requests to the node
  // and we didn't plan for batching and rate limiting with retries
  const getSafesNonceAtBlock = async ({ requests }) => {
    const networkWeb3Map = {};

    const networkSafeContract = {};

    const promises = requests.map(({ networkId, safeAddress, blockNumber }) => {
      if (!networkWeb3Map[networkId]) {
        networkWeb3Map[networkId] = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      }

      const web3RpcInstance = networkWeb3Map[networkId];

      if (!networkSafeContract[networkId]) {
        networkSafeContract[networkId] = {};
      }

      if (!networkSafeContract[networkId][safeAddress]) {
        networkSafeContract[networkId][safeAddress] = new web3RpcInstance.eth.Contract(nonceAbi, safeAddress);
      }

      const gnosisContract = networkSafeContract[networkId][safeAddress];

      return gnosisContract.methods.nonce().call({}, blockNumber);
    });

    const response = await Promise.allSettled(promises);

    return response.map(({ value }, index) => ({
      ...requests[index],
      nonce: value,
    }));
  };

  const getSafesNonce = async ({ requests }) => {
    const networkWeb3Mapping = {};
    const networkMultiCallMapping = {};
    const networkMultiCallRequestMapping = {};

    requests.forEach(({ safeAddress, networkId }) => {
      if (!networkWeb3Mapping[networkId]) {
        networkWeb3Mapping[networkId] = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      }

      const web3RpcInstance = networkWeb3Mapping[networkId];

      if (!networkMultiCallMapping[networkId]) {
        const multiCallContractAddress = config.networks[networkId].multiCallContract;
        networkMultiCallMapping[networkId] = new MultiCall(web3RpcInstance, multiCallContractAddress);
      }

      if (!networkMultiCallRequestMapping[networkId]) {
        networkMultiCallRequestMapping[networkId] = [];
      }

      networkMultiCallRequestMapping[networkId].push(_getRequest({ safeAddress, networkId, web3RpcInstance }));
    });

    const multiCallPromises = [];

    for (const [networkId, multiCall] of Object.entries(networkMultiCallMapping)) {
      multiCallPromises.push(multiCall.all([networkMultiCallRequestMapping[networkId]]));
    }

    const multiCallResponse = (await Promise.allSettled(multiCallPromises)).filter(({ status }) => status === 'fulfilled').map(({ value }) => value);

    return _parseResponse({ multiCallResponse });
  };

  return {
    getSafesNonce,
    getSafesNonceAtBlock,
  };
});
