const { web3, config } = require('../factory');

describe('Transaction', () => {
  it('Pending transaction', async () => {
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[4].networkRpcUrl);
    web3RpcInstance.eth
      .subscribe('pendingTransactions', (error, result) => {
        console.log(error);
        console.log(result);
      })
      .on('data', (transactionHash) => {
        web3RpcInstance.eth.getTransaction(transactionHash).then((transaction) => {
          console.log(transaction);
        });
      });
  });
});
