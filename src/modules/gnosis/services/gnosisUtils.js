const { define } = require('src/containerHelper');
const chunk = require('lodash/chunk');

module.exports = define('gnosisUtils', ({ logger }) => {
  const nonceAbi = [
    { inputs: [], name: 'nonce', outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  ];

  const getSafesNonceAtBlock = async ({ requests, networkWeb3 }) => {
    return new Promise(async (resolve) => {
      const networkBatchRequests = {};
      const networkSafeContract = {};

      const result = [];

      requests.forEach(({ networkId, address, blockNumber }) => {
        const web3RpcInstance = networkWeb3[networkId];

        if (!networkSafeContract[networkId]) {
          networkSafeContract[networkId] = {};
        }

        if (!networkSafeContract[networkId][address]) {
          networkSafeContract[networkId][address] = new web3RpcInstance.eth.Contract(nonceAbi, address);
        }

        const gnosisContract = networkSafeContract[networkId][address];

        if (!networkBatchRequests[networkId]) {
          networkBatchRequests[networkId] = [];
        }

        networkBatchRequests[networkId].push(
          gnosisContract.methods.nonce().call.request({}, blockNumber, (err, nonce) => {
            if (err) {
              logger.error(`Failed to get nonce for safe ${address} on network ${networkId} at block ${blockNumber} with error: ${err}`);
              result.push({ networkId, safeAddress: address, blockNumber, success: false });
            } else {
              result.push({ networkId, safeAddress: address, blockNumber, success: true, nonce });
            }
          })
        );
      });

      for (const [networkId, batchRequests] of Object.entries(networkBatchRequests)) {
        // chunk batchRequests in batches of 50 using lodash to prevent callback overload
        const batchRequestsChunks = chunk(batchRequests, 50);

        for (const batchRequestsChunk of batchRequestsChunks) {
          const fetchedSoFar = result.length;
          const waitUntil = fetchedSoFar + batchRequestsChunk.length;

          const batch = new networkWeb3[networkId].BatchRequest();
          batchRequestsChunk.forEach((batchRequest) => {
            batch.add(batchRequest);
          });
          batch.execute();

          // wait until the chunk is done
          while (true) {
            logger.info(`fetched ${result.length - fetchedSoFar} out of ${batchRequestsChunk.length} nonces for network ${networkId}`);
            if (result.length === waitUntil) {
              break;
            }

            // sleep 1 second
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }
        }
      }

      resolve(result.filter((r) => r.success));
    });
  };

  return {
    getSafesNonceAtBlock,
  };
});
