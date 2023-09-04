const { define } = require('src/containerHelper');
const chunk = require('lodash/chunk');

module.exports = define('gnosisUtils', ({ logger, constants, userService, web3, config, gnosisAssets }) => {
  const nonceAbi = [
    { inputs: [], name: 'nonce', outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  ];

  const EMPTY_STATES = ['0', 0, '', '0x', null, undefined];

  const isRejectTx = (safeTx) => {
    return EMPTY_STATES.includes(safeTx.data) && EMPTY_STATES.includes(safeTx.value);
  };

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

  const buildUserActionsFromSafeTx = async (safeTx) => {
    const result = [];

    const isRejectTxn = EMPTY_STATES.includes(safeTx.data) && EMPTY_STATES.includes(safeTx.value);

    for (const confirmation of safeTx?.confirmations ?? []) {
      const { owner, submissionDate, transactionHash, signature } = confirmation;

      // eslint-disable-next-line no-nested-ternary
      const action = isRejectTxn
        ? transactionHash
          ? constants.TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE
          : constants.TRANSACTION.USER_ACTION_STATUS.REJECT
        : transactionHash
        ? constants.TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE
        : constants.TRANSACTION.USER_ACTION_STATUS.APPROVE;

      const user = await userService.findUserByWalletAddress(owner);
      let userId;
      if (user) {
        userId = user.id;
      } else {
        const newUser = {
          walletAddress: owner,
          name: '',
          user_additional_info: { isVerified: 0 },
        };
        const newUserSequelizeRes = await userService.bulkCreateUsers([newUser]);
        userId = newUserSequelizeRes[0].id;
      }

      result.push({
        userId,
        signingAddress: owner,
        signature,
        createdAt: submissionDate,
        action,
      });
    }

    return result;
  };

  const getContractTransactionHash = async ({
    networkId,
    safeAddress,
    to,
    value,
    data,
    operation,
    gasToken,
    safeTxGas,
    baseGas,
    gasPrice,
    refundReceiver,
    nonce,
  }) => {
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const contract = new web3RpcInstance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, safeAddress);
    return contract.methods.getTransactionHash(to, value, data, operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver, nonce).call();
  };

  return {
    getSafesNonceAtBlock,
    buildUserActionsFromSafeTx,
    isRejectTx,
    getContractTransactionHash,
  };
});
