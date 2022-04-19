/* eslint-disable */
const { includes } = require('ramda');

module.exports = ({ logger, config }) => {
  const getTransactionFromBlockIfExists = async ({
    startBlockNumber,
    endBlockNumber,
    executorAddress,
    nonce,
    web3RpcInstance,
    originalTransaction,
  }) => {
    for (let blockNumber = startBlockNumber; blockNumber <= endBlockNumber; blockNumber++) {
      const transactionCount = await web3RpcInstance.eth.getTransactionCount(executorAddress, blockNumber);
      if (transactionCount === nonce + 1) {
        const block = await web3RpcInstance.eth.getBlock(blockNumber, false);
        if (includes(originalTransaction.hash, block.transactions)) {
          const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(originalTransaction.hash);
          return {
            transactionReceipt,
            transactionStatus: 'ORIGINAL',
            endBlockNumber,
          };
        } else {
          const blockWithTransactions = await web3RpcInstance.eth.getBlock(blockNumber, true);
          const minedTransaction = blockWithTransactions.transactions.find((transaction) => transaction.from === executorAddress && nonce === nonce);
          const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(minedTransaction.hash);
          const transactionStatus =
            minedTransaction.to === originalTransaction.to && minedTransaction.input === originalTransaction.input ? 'RESUBMITTED' : 'REPLACED';
          return {
            transactionReceipt,
            transactionStatus,
            endBlockNumber,
          };
        }
      }
    }
  };

  const getTransactionReceipt = async ({ networkId, transactionHash, startBlockNumber, web3RpcInstance, executorAddress, internalTransaction }) => {
    const transaction = await web3RpcInstance.eth.getTransaction(transactionHash);
    logger.info(`Transaction Object :: ${JSON.stringify(transaction)}`);
    const timeout = config.networks[networkId].pollTimeInMs;
    const transactionReceiptAsync = (resolve, reject) => {
      web3RpcInstance.eth.getTransactionCount(executorAddress, 'latest', async (error, count) => {
        if (error) {
          logger.error(`error when fetching transaction receipt for transactionHash: ${transactionHash} with error`, error);
          reject(error);
        } else if (count < (transaction?.nonce ?? -1) + 1) {
          logger.info(
            `transaction receipt not found or blockNumber requirement not met for transactionHash: ${transactionHash} and user nonce is ${count} and account nonce is ${transaction?.nonce}`
          );
          setTimeout(() => transactionReceiptAsync(resolve, reject), timeout);
        } else {
          const endBlockNumber = await web3RpcInstance.eth.getBlockNumber();
          const receipt = await getTransactionFromBlockIfExists({
            startBlockNumber,
            endBlockNumber,
            executorAddress,
            nonce: transaction.nonce,
            web3RpcInstance,
            originalTransaction: transaction,
          });
          resolve(receipt);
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
