/* eslint-disable */
const Web3 = require('web3');

module.exports = ({ logger }) => {
  const getTransactionReceiptMined = ({ transactionHash, web3RpcInstance, timeout }) => {
    const transactionReceiptAsync = (resolve, reject) => {
      web3RpcInstance.eth.getTransactionReceipt(transactionHash, (error, receipt) => {
        if (error) {
          logger.error(`error when fetching transaction receipt for transactionHash: ${transactionHash} with error`, error);
          reject(error);
        } else if (receipt == null) {
          logger.info(
            `transaction receipt not found or blockNumber requirement not met for transactionHash: ${transactionHash} with receipt`,
            receipt
          );
          setTimeout(() => transactionReceiptAsync(resolve, reject), timeout);
        } else {
          logger.info(`fetched transaction receipt for transactionHash: ${transactionHash} with receipt`, receipt);
          resolve(receipt);
        }
      });
    };

    return new Promise(transactionReceiptAsync);
  };

  return { getTransactionReceiptMined };
};
