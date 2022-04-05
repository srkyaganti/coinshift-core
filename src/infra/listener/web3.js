/* eslint-disable */
const Web3 = require('web3');

module.exports = ({ logger }) => {
  const getTransactionReceipt = async ({ transactionHash, web3RpcInstance, exectorAddress, internalTransaction }) => {
    const { nonce } = await web3RpcInstance.eth.getTransaction(transactionHash);

    const transactionReceiptAsync = (resolve, reject) => {
      web3RpcInstance.eth.getTransactionCount(exectorAddress, 'latest', (error, count) => {
        if (error) {
          logger.error(`error when fetching transaction receipt for transactionHash: ${transactionHash} with error`, error);
          reject(error);
        } else if (count < nonce + 1) {
          logger.info(`transaction receipt not found or blockNumber requirement not met for transactionHash: ${transactionHash}`);
          setTimeout(() => transactionReceiptAsync(resolve, reject), timeout);
        } else {
          logger.info(`fetched transaction receipt for transactionHash: ${transactionHash} with receipt :: ${JSON.stringify(receipt)}`);
          //getting a transactionReceipt for a given exectorAddress at a given nonce
          const receipt = { transactionHash: '' };

          if (receipt.transactionHash === transactionHash) {
          } else {
            if (receipt.to === internalTransaction.safeAddress && receipt.calldata === internalTransaction.calldata) {
              //get receipt.transactionHash & save it to database
              //verify calldata to make sure this is the same txn with higher gas price
              //price bump up happened
            } else {
              //programmatically submitted a competing txn
              //our txn got out competed -> failure gas insufficient, out competed
            }
          }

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

  return { getTransactionReceiptMined };
};
