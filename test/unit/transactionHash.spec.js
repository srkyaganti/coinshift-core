const { services, logger, web3, config, repositories } = require('../factory');
const gnosisSafeL2V130 = require('../../src/modules/blockchain/services/evm/gnosis/assets/v1.3.0/gnosis_safe_l2.json');

describe('Transaction Hash', async () => {
  it('Capture transaction hash for safe creation', async () => {
    const transactionEntityActionLogService = services('transactionEntityActionLogService');
    const transactionHashService = services('transactionHashService');
    const accountService = services('accountService');
    const accountRepository = repositories('accountRepository');
    const account = await accountRepository.findAllBy(['id'], {});
    const accountId = account[0].id;
    const transactionAction = await transactionEntityActionLogService.findTransactionActionById(accountId);
    // backend
    const {
      callData: {
        defaultSigningStrategy: { defaultAction },
      },
    } = transactionAction;
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[4].networkRpcUrl);
    logger.info(`CallData is ${JSON.stringify(defaultAction)}`);

    // frontend
    const tx = {
      to: defaultAction.to,
      data: defaultAction.calldata,
      value: 0,
      gas: defaultAction.gasLimit,
      gasPrice: 2 * 10 ** 9,
    };
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      tx,
      '2a43430e853717b60f996cfc5fd565e9c67fcf77394c783f92f244bb4495c41c'
    );
    const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    const { transactionHash } = transaction;
    // backend
    logger.info(`transaction :: ${transactionHash}`);
    await accountService.captureTransactionHash({ data: { id: accountId, transactionHash } });
    logger.info(`Transaction submitted to blockchain`);
    await transactionHashService.captureReceiptByTransactionHash({
      data: { entityType: 'ACCOUNT', entityId: accountId, transactionHash, callData: transactionAction.callData },
    });
  });

  it('Get account Address nonce', async () => {
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[4].networkRpcUrl);
    const gnosisSafeVersionContract = new web3RpcInstance.eth.Contract(gnosisSafeL2V130.abi, '0x62C236eDf6310a0298e54CCA8D6fa6a0cBF9B324');
    logger.info(await gnosisSafeVersionContract.methods.nonce().call());

    const walletAddress = '0x5222318905891ae154c3fa5437830caa86be5499';
    console.log(web3.checkSum(walletAddress));
  });

  it('Wallet Address Checksum', async () => {
    const walletAddress = '0x5222318905891ae154c3fa5437830caa86be5499';
    console.log(web3.checkSum(walletAddress));
  });
});
