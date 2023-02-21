const { define } = require('src/containerHelper');

module.exports = define('gnosisUtils', () => {
  const nonceAbi = [
    { inputs: [], name: 'nonce', outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  ];

  // This method is dangerous to run with a lot of requests
  // since it will make a lot of requests to the node
  // we didn't plan for batching and rate limiting with retries
  const getSafesNonceAtBlock = async ({ requests, networkIdWeb3Map }) => {
    const networkSafeContract = {};

    const promises = requests.map(({ networkId, safeAddress, blockNumber }) => {
      const web3RpcInstance = networkIdWeb3Map[networkId];

      if (!networkSafeContract[networkId]) {
        networkSafeContract[networkId] = {};
      }

      if (!networkSafeContract[networkId][safeAddress]) {
        networkSafeContract[networkId][safeAddress] = new web3RpcInstance.eth.Contract(nonceAbi, safeAddress);
      }
      getSafesNonceAtBlock;
      const gnosisContract = networkSafeContract[networkId][safeAddress];

      return gnosisContract.methods.nonce().call({}, blockNumber);
    });

    const response = await Promise.allSettled(promises);

    return response.map(({ value: nonce, status, reason: error }, index) => ({
      ...requests[index],
      success: status === 'fulfilled',
      error,
      nonce,
    }));
  };

  return {
    getSafesNonceAtBlock,
  };
});
