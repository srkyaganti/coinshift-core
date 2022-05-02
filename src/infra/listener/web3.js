/*eslint-disable */
const { includes } = require('ramda');
const semver = require('semver');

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

module.exports = ({ logger, config, web3, gnosisAssets, utils }) => {
  const getSafeContract = async ({ safeAddress, networkId }) => {
    const web3Instance = web3.getWsWeb3Instance(config.networks[parseInt(networkId, 10)].wsUrl);
    const gnosisSafeVersionContract = new web3Instance.eth.Contract(gnosisSafeVersionAbi, safeAddress);
    const safeVersion = await gnosisSafeVersionContract.methods.VERSION().call();
    const isSafeVersionAbove130 = semver.satisfies(safeVersion, '>=1.3.0');
    const gnosisAbi = isSafeVersionAbove130 ? gnosisAssets['v1.3.0'].gnosisSafe.abi : gnosisAssets['v1.2.0'].gnosisSafe.abi;
    return new web3Instance.eth.Contract(gnosisAbi, safeAddress);
  };

  const listenforGnosisEvents = async (proxyContract, fromBlock) => {
    try {
      return new Promise((resolve) => {
        proxyContract.events.ExecutionSuccess({ fromBlock }, (err) => {
          err && resolve(false);
          resolve(true);
        });
        proxyContract.events.ExecutionFailure({ fromBlock }, (err) => {
          err && resolve(false);
          resolve(false);
        });
      });
    } catch (error) {
      logger.error(`Error while calling blockchain `, error);
      return false;
    }
  };

  const getTransactionFromBlockIfExists = async ({
    startBlockNumber,
    endBlockNumber,
    executorAddress,
    nonce,
    web3RpcInstance,
    originalTransaction,
    safeAddress,
    networkId,
  }) => {
    for (let blockNumber = startBlockNumber; blockNumber <= endBlockNumber; blockNumber++) {
      const transactionCount = await web3RpcInstance.eth.getTransactionCount(executorAddress, blockNumber);
      logger.info(`Executor transaction nonce :: ${transactionCount} and transaction nonce :: ${nonce}`);
      let proxyContract;
      safeAddress && (proxyContract = await getSafeContract({ safeAddress, networkId }));
      if (transactionCount === nonce + 1) {
        const block = await web3RpcInstance.eth.getBlock(blockNumber, false);
        if (includes(originalTransaction.hash, block.transactions)) {
          const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(originalTransaction.hash);
          if (proxyContract) {
            transactionReceipt.status = await listenforGnosisEvents(proxyContract, startBlockNumber);
          }
          return { transactionReceipt, transactionStatus: 'ORIGINAL', endBlockNumber };
        }
        const blockWithTransactions = await web3RpcInstance.eth.getBlock(blockNumber, true);
        const minedTransaction = blockWithTransactions.transactions.find(
          (transaction) => transaction.from === executorAddress && transaction.nonce === nonce
        );
        if (minedTransaction) {
          const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(minedTransaction.hash);
          const transactionStatus =
            minedTransaction.to === originalTransaction.to && minedTransaction.input === originalTransaction.input ? 'RESUBMITTED' : 'REPLACED';
          if (proxyContract) {
            transactionReceipt.status = await listenforGnosisEvents(proxyContract, startBlockNumber);
          }
          return { transactionReceipt, transactionStatus, endBlockNumber };
        }
      }
    }
    throw new Error(`Hash not found between ${startBlockNumber} & ${endBlockNumber}`);
  };

  const getTransactionReceipt = async ({
    networkId,
    safeAddress,
    transactionHash,
    startBlockNumber,
    web3RpcInstance,
    executorAddress,
    blockConfirmations = 12,
  }) => {
    //TODO: replace getting txn from blockchain with internal data because we need the following fields only
    //1. nonce
    //2. to
    //3. input/calldata

    let transaction = await web3RpcInstance.eth.getTransaction(transactionHash);
    let attempt = 20;
    const timeout = config.networks[networkId].pollTimeInMs;
    if (!transaction) {
      while (attempt > 0) {
        transaction = await web3RpcInstance.eth.getTransaction(transactionHash);
        if (!!transaction) {
          break;
        }
        attempt--;
        await utils.sleep(timeout);
      }
    }

    let firstConfirmedBlock;

    logger.info(`Transaction Object :: ${JSON.stringify(transaction)}`);
    const transactionReceiptAsync = (resolve, reject) => {
      web3RpcInstance.eth.getTransactionCount(executorAddress, 'latest', async (error, count) => {
        if (error) {
          //TODO: build a logic to retry this few times before giving up with exponential backoff and total retry count :: Vikram
          logger.error(`error when fetching transaction receipt for transactionHash: ${transactionHash} with error`, error);
          reject(error);
        } else if (transaction && count < (transaction?.nonce ?? -1) + 1) {
          logger.info(
            `transaction receipt not found or blockNumber requirement not met for transactionHash: ${transactionHash} and user nonce is ${count} and transaction nonce is ${transaction?.nonce}`
          );
          setTimeout(() => transactionReceiptAsync(resolve, reject), timeout);
        } else {
          if (!firstConfirmedBlock) {
            const firstConfirmedBlock = await web3RpcInstance.eth.getBlockNumber();
            while (true) {
              await utils.sleep(timeout);
              const latestBlock = await web3RpcInstance.eth.getBlockNumber();
              if (latestBlock - firstConfirmedBlock > blockConfirmations) {
                break;
              }
            }
            setTimeout(() => transactionReceiptAsync(resolve, reject), 0);
          }

          const endBlockNumber = (await web3RpcInstance.eth.getBlockNumber()) + 1;

          try {
            logger.info(`StartBlockNumber and endblockNumber are ${startBlockNumber} and ${endBlockNumber} for transactionId ${transactionHash}`);
            const receipt = await getTransactionFromBlockIfExists({
              startBlockNumber,
              endBlockNumber,
              executorAddress,
              nonce: transaction.nonce,
              web3RpcInstance,
              originalTransaction: transaction,
              networkId,
              safeAddress,
            })
              .then((res) => res)
              .catch((err) => {
                throw err;
              });
            resolve(receipt);
          } catch (error) {
            reject(error);
          }
        }
      });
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
