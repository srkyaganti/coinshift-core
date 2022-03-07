const { services, logger, web3, config, repositories } = require('../factory');

describe('Transaction Hash', async () => {
  it('Capture transaction hash for safe creation', async () => {
    const transactionEntityActionLogService = services('transactionEntityActionLogService');
    const transactionHashService = services('transactionHashService');
    const accountService = services('accountService');
    const accountRepository = repositories('accountRepository');
    const account = await accountRepository.findAllBy(['id'], {});
    const accountId = account[0].id;
    const transactionAction = await transactionEntityActionLogService.findTransactionActionById(accountId);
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
    logger.info(`Transaction submitted to blockchain`);
    await transactionHashService.captureReceiptByTransactionHash({
      data: { entityType: 'ACCOUNT', entityId: accountId, transactionHash, callData },
    });
    // BE => this is our main service to update account address

    // TODO: capture accountAddress from web3 event listener and call function addAccountAddress.
  });
});
