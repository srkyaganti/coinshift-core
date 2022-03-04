/* eslint-disable */
const Web3 = require('web3');
const container = require('../../container');

module.exports = () => {
  const web3 = new Web3();

  const { logger } = container.cradle;

  const getRpcWeb3Instance = (url) => new Web3(new Web3.providers.HttpProvider(url));

  const getWsWeb3Instance = (url) => new Web3(new Web3.providers.WebsocketProvider(url));

  const sign = (message, privateKey) => web3.eth.accounts.sign(message, privateKey);

  const verify = (message, signature) => web3.eth.accounts.recover(message, signature);

  const getTransactionReceiptMined = ({ transactionHash, web3RpcInstance, blockConfirmations, timeout }) => {
    const transactionReceiptAsync = (resolve, reject) => {
      web3RpcInstance.eth.getTransactionReceipt(transactionHash, (error, receipt) => {
        if (error) {
          logger.error(`error when fetching transaction receipt for transactionHash: ${transactionHash} with error`, error);
          reject(error);
        } else if (receipt == null || receipt.blockNumber < blockConfirmations) {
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

  return {
    web3,
    sign,
    verify,
    getRpcWeb3Instance,
    getWsWeb3Instance,
    getTransactionReceiptMined,
  };
};
