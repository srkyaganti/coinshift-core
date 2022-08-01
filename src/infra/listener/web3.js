// /*eslint-disable */
const { includes } = require('ramda');
const semver = require('semver');
const retry = require('async-retry');

const gnosisSafeVersionAbi = [
  {
    constant: true,
    inputs: [],
    name: 'VERSION',
    outputs: [{ name: '', type: 'string' }],
    payable: false,
    stateMutability: 'view',
    type: 'function',
  },
];

module.exports = ({ logger, config, web3, gnosisAssets, utils, gnosisService }) => {
  const getSafeContract = async ({ safeAddress, networkId }) => {
    const web3Instance = web3.getWsWeb3Instance(config.networks[parseInt(networkId, 10)].wsUrl);
    const gnosisSafeVersionContract = new web3Instance.eth.Contract(gnosisSafeVersionAbi, safeAddress);
    const safeVersion = await utils.rpcCall(gnosisSafeVersionContract.methods.VERSION().call(), 5);
    const isSafeVersionAbove130 = semver.satisfies(safeVersion, '>=1.3.0');
    const gnosisAbi = isSafeVersionAbove130 ? gnosisAssets['v1.3.0'].gnosisSafe.abi : gnosisAssets['v1.2.0'].gnosisSafe.abi;
    return new web3Instance.eth.Contract(gnosisAbi, safeAddress);
  };

  const listenforGnosisEvents = async ({ safeAddress, networkId, fromBlock }) => {
    let attempt = 0;
    const retryEvent = async (resolve, reject) => {
      const proxyContract = await getSafeContract({ safeAddress, networkId });
      attempt++;
      try {
        return new Promise((res) => {
          proxyContract.events.ExecutionSuccess({ fromBlock }, (err) => {
            if (err) {
              logger.error(`Websocket connection for getting gnosis tx event`, err);
              if (attempt > 5) {
                utils.sleep(5000).then(() => retryEvent(resolve, reject));
              }
              res(false);
            }
            res(true);
          });
          proxyContract.events.ExecutionFailure({ fromBlock }, (err) => {
            if (err) {
              logger.error(`Websocket connection for getting gnosis tx event`, err);
              if (attempt > 5) {
                utils.sleep(5000).then(() => retryEvent(resolve, reject));
              }
              res(false);
            }
            res(false);
          });
        })
          .then((result) => resolve(result))
          .catch((err) => reject(err));
      } catch (error) {
        logger.error(`Error while calling blockchain `, error);
        return false;
      }
    };
    return new Promise(retryEvent);
  };

  const getTransactionFromBlockIfExists = async ({
    startBlockNumber,
    endBlockNumber,
    executorAddress,
    web3RpcInstance,
    userNonce,
    metadata,
    safeAddress,
    networkId,
    transactionHash,
    transaction: originalTransaction,
  }) => {
    let transactionStatus = 'ORIGINAL';
    let transactionReceipt = null;
    let ownersArr = [executorAddress];
    if (safeAddress) {
      const ownersMap = await gnosisService.getSafeOwners({
        requests: [{ safeAddress, networkId }],
      });
      const { owners } = ownersMap?.[safeAddress]?.[networkId] || [];
      ownersArr = ownersArr.concat(owners);
    }
    for (let blockNumber = startBlockNumber; blockNumber <= endBlockNumber; blockNumber++) {
      const transactionCount = await web3RpcInstance.eth.getTransactionCount(executorAddress, blockNumber);
      logger.info(`Executor transaction nonce :: ${transactionCount} and user nonce :: ${userNonce} and blockNumber :: ${blockNumber}`);
      if (transactionCount === userNonce + 1) {
        const block = await web3RpcInstance.eth.getBlock(blockNumber, false);
        if (block.transactions && includes(transactionHash, block.transactions)) {
          transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
          if (transactionReceipt.status) {
            logger.info(`Transaction Receipt status :: ${transactionReceipt.status}`);
            // if top level transaction is failed then return
            if (!transactionReceipt.status) {
              throw new Error(`transaction is reverted on blockchain for transaction hash:: ${transactionHash}`);
            }
            if (!!safeAddress) {
              transactionReceipt.status = await listenforGnosisEvents({ safeAddress, networkId, fromBlock: startBlockNumber });
              logger.info(`Transaction Gnosis event status :: ${transactionReceipt.status}`);
            }
            if (transactionReceipt.status) {
              return { transactionReceipt, transactionStatus, endBlockNumber };
            }
            transactionStatus = 'ORIGINAL';
          }
        }
        const blockWithTransactions = await web3RpcInstance.eth.getBlock(blockNumber, true);
        for (const owner of ownersArr) {
          const minedTransactions = blockWithTransactions.transactions.filter((transaction) => transaction.from === owner);
          if (minedTransactions && minedTransactions.length) {
            for (const minedTransaction of minedTransactions) {
              logger.info(`Transaction Receipt status :: ${transactionReceipt.status}`);
              transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(minedTransaction.hash);
              transactionStatus =
                minedTransaction.to === metadata.to && minedTransaction.input === originalTransaction.input ? 'RESUBMITTED' : 'REPLACED';
              // if top level transaction is failed then return
              if (!transactionReceipt.status) {
                throw new Error(`transaction is reverted on blockchain for transaction hash:: ${minedTransaction.hash}`);
              }
              if (!!safeAddress) {
                transactionReceipt.status = await listenforGnosisEvents({ safeAddress, networkId, fromBlock: startBlockNumber });
                logger.info(`Transaction Gnosis event status :: ${transactionReceipt.status}`);
              }
              if (transactionReceipt.status) {
                return { transactionReceipt, transactionStatus, endBlockNumber };
              }
            }
          }
        }
      }
    }
    throw new Error(
      `Hash not found between ${startBlockNumber} & ${endBlockNumber} or transaction is reverted on blockchain :: ${JSON.stringify(
        transactionReceipt
      )}`
    );
  };

  const getTransactionReceipt = async ({
    networkId,
    safeAddress,
    transactionHash,
    startBlockNumber,
    web3RpcInstance,
    executorAddress,
    metadata,
    blockConfirmations = 2,
  }) => {
    const timeout = config.networks[networkId].pollTimeInMs;
    let firstConfirmedBlock;

    // TODO: add retries for this line for 3 times with 2000 delay
    let transaction = await web3RpcInstance.eth.getTransaction(transactionHash);

    // if after retries transaction is null
    // add alerts
    // build an admin API to manually retry the txn status
    if (!transaction) {
      let attempt = 50;
      while (attempt > 0 && !transaction) {
        transaction = await web3RpcInstance.eth.getTransaction(transactionHash);
        if (!!transaction) {
          break;
        }
        attempt--;
        await utils.sleep(timeout);
      }
    }
    logger.info(`Transaction Object :: ${JSON.stringify(transaction)}`);

    const userNonce = transaction.nonce;

    const transactionReceiptAsync = async (resolve, reject) => {
      try {
        let transactionCount = Number.MAX_SAFE_INTEGER;
        let attempts = 50;

        do {
          await utils.sleep(5000);
          transactionCount = await retry(() => web3RpcInstance.eth.getTransactionCount(executorAddress), {
            retries: 3,
          });
          attempts--;
          if (attempts === 0) {
            logger.error(
              `unable to get txn confirmation using getTransactionCount of executorAddress for  transactionHash: ${transactionHash} and networkId: ${networkId}`
            );
            throw new Error(
              `unable to get txn confirmation using getTransactionCount of executorAddress for  transactionHash: ${transactionHash} and networkId: ${networkId}`
            );
          }
        } while (transactionCount < userNonce + 1);

        if (!firstConfirmedBlock) {
          firstConfirmedBlock = await web3RpcInstance.eth.getBlockNumber();
          /* eslint no-constant-condition: ["error", { "checkLoops": false }] */
          while (true) {
            await utils.sleep(timeout);
            const latestBlock = await web3RpcInstance.eth.getBlockNumber();
            logger.info(`latestBlock ${latestBlock} firstConfirmedBlock ${firstConfirmedBlock} blockConfirmations ${blockConfirmations}`);
            if (latestBlock - firstConfirmedBlock >= blockConfirmations) {
              break;
            }
          }
          // setTimeout(() => transactionReceiptAsync(resolve, reject), 0);
        }

        logger.info(`StartBlockNumber and endblockNumber are ${startBlockNumber} and ${firstConfirmedBlock} for transactionId ${transactionHash}`);
        const receipt = await getTransactionFromBlockIfExists({
          startBlockNumber,
          endBlockNumber: firstConfirmedBlock + 2, // block number range not working for arbitrum, adding 2 for safety
          executorAddress,
          web3RpcInstance,
          metadata,
          transaction,
          networkId,
          safeAddress,
          transactionHash,
          userNonce,
        }).catch((err) => {
          throw err;
        });
        resolve(receipt);
      } catch (error) {
        logger.error(error);
        reject(error);
      }
    };
    return new Promise(transactionReceiptAsync);
  };

  const getTransactionReceiptMined = ({ transactionHash, web3RpcInstance, timeout }) => {
    const transactionReceiptAsync = (resolve, reject) => {
      web3RpcInstance.eth.getTransactionReceipt(transactionHash, (error, receipt) => {
        if (error) {
          logger.error(`error when fetching transaction receipt for transactionHash: ${transactionHash} with error`, error);
          reject(error);
        } else if (receipt == null) {
          logger.info(`transaction receipt not found or blockNumber requirement not met for transactionHash: ${transactionHash}`);
          setTimeout(() => transactionReceiptAsync(resolve, reject), timeout);
        } else {
          logger.info(`fetched transaction receipt for transactionHash: ${transactionHash} with receipt :: ${JSON.stringify(receipt)}`);
          resolve(receipt);
        }
      });
    };

    return new Promise(transactionReceiptAsync);
  };

  return { getTransactionReceiptMined, getTransactionReceipt };
};
