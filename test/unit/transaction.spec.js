const { web3, config, logger } = require('../factory');

describe('Transaction', () => {
  // eslint-disable-next-line no-promise-executor-return
  const delay = async (time) => new Promise(() => setTimeout(() => {}, time));
  it('Pending transaction', async () => {
    const web3RpcInstance = await web3.getWsWeb3Instance(config.networks[4].wsUrl);
    const promise = new Promise((resolve, reject) => {
      web3RpcInstance.eth
        .subscribe('pendingTransactions', (error, result) => {
          if (error) {
            reject(error);
          }
        })
        .on('data', (transactionHash) => {
          web3RpcInstance.eth.getTransaction(transactionHash).then(async (transaction) => {
            if (transaction) {
              resolve(transaction);
            }
          });
        });
    });
    await promise.then((res) => {
      delay(10000);
      logger.info('transaction recepipt response', res);
    });
  });
});
