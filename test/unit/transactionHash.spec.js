/* eslint-disable prefer-arrow-callback */
const { expect } = require('chai');
const { services, logger, web3, config, gnosisAssets, repositories } = require('../factory');

describe('Transaction Hash', async function () {
  it('Capture transaction hash for safe creation', async function () {
    const transactionActionService = services('transactionActionService');
    const accountService = services('accountService');
    const accountRepository = repositories('accountRepository');
    const account = await accountRepository.findAllBy(['id'], {});
    const accountId = account[0].id;
    const transactionAction = await transactionActionService.findTransactionActionById(accountId);
    // the length of ownerAddresses should be greater than threshold
    const { callData } = transactionAction;
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[4].networkRpcUrl);
    logger.info(`CallData is ${JSON.stringify(callData)}`);

    // frontend
    const tx = { to: callData.default.to, data: callData.default.calldata, value: 0, gas: callData.default.gasLimit, gasPrice: 2 * 10 ** 9 };
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      tx,
      '2a43430e853717b60f996cfc5fd565e9c67fcf77394c783f92f244bb4495c41c'
    );
    const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    const { transactionHash } = transaction;
    logger.info(`transaction :: ${transactionHash}`);
    await accountService.captureTransactionHash({ data: { id: accountId, transactionHash } });
    this.timeout(5000);
    logger.info(`Transaction submitted to blockchain`);
    const gnosisProxyContract = new web3RpcInstance.eth.Contract(gnosisAssets.latest.proxyFactory.abi, callData.default.to);
    const events = await gnosisProxyContract.getPastEvents('ProxyCreation', {
      fromBlock: transaction.blockNumber,
      toBlock: transaction.blockNumber,
    });
    const event = events.find((singleEvent) => singleEvent.transactionHash === transaction.transactionHash);
    this.timeout(0);
    await accountService.addAccountAddress({ accountAddress: event.returnValues.proxy, transactionHash });
  });
});
