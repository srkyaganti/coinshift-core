const { services, logger, infra, config, gnosisAssets, repositories } = require('../factory');

describe('Web3 Transaction', () => {
  it('Create Safe Call data', async () => {
    const web3 = infra('web3');
    const localNetworkId = 137;
    const gnosisService = services('gnosisService');
    const user1PrivateKey = 'REDACTED';
    const [threshold, networkId, ownerAddresses] = [
      '2',
      `${localNetworkId}`,
      ['0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9', '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f'],
    ];
    const signinStrategy = await gnosisService.createSafeCallData({ threshold, networkId, ownerAddresses });
    logger.info(`CallData is ${signinStrategy.defaultSigningStrategy.defaultAction.calldata}`);
    const to = gnosisAssets.latest.proxyFactory.networkAddresses[localNetworkId];
    const tx = { to, data: signinStrategy.defaultSigningStrategy.defaultAction.calldata, value: 0, gas: 2250000, gasPrice: 2 * 10 ** 9 };
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[localNetworkId].networkRpcUrl);
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(tx, user1PrivateKey);
    const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    const { transactionHash } = transaction;
    logger.info(transactionHash);
  });

  const generateSign = (web3, transactionData, privateKey) => {
    const web3signature = web3.sign(transactionData, privateKey);
    const { signature } = web3signature;
    let sigV = parseInt(signature.slice(-2), 16);
    if (sigV === 0 || sigV === 1) {
      sigV += 31;
    }
    if (sigV === 27 || sigV === 28) {
      sigV += 4;
    }
    const finalSignature = signature.slice(0, -2) + sigV.toString(16);
    return finalSignature;
  };

  it('Create transfer callData', async () => {
    const web3 = infra('web3');

    const accountRepository = repositories('accountRepository');
    const organisationService = services('organisationService');
    const owner1 = {
      privateKey: '2a43430e853717b60f996cfc5fd565e9c67fcf77394c783f92f244bb4495c41c',
      walletAddress: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9',
    };
    const owner2 = {
      privateKey: 'REDACTED',
      walletAddress: '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f',
    };
    const accountObj = await accountRepository.findAllBy(['id', 'accountAddress'], { accountAddress: '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df' });
    const organisationArr = await organisationService.findAllOrgByName(['COINSHIFT']);
    const gnosisService = services('gnosisService');
    const data = {
      operations: [
        {
          type: 'ERC20_OUTGOING',
          to: owner1.walletAddress,
          amount: 100,
          token: { address: '0xc3dbf84abb494ce5199d5d4d815b10ec29529ff8', decimal: 18 },
        },
        {
          type: 'ERC20_OUTGOING',
          to: owner2.walletAddress,
          amount: 1,
          token: { address: '0x0000000000000000000000000000000000000000', decimal: 18 },
        },
      ],
      networkId: 4,
      safeAddress: accountObj[0]?.accountAddress,
      accountId: accountObj[0]?.id,
      organisationId: organisationArr[0]?.id,
    };
    const { metadata, signingData } = await gnosisService.encodeTransactionActionsSignatureData(data);
    const owner1Signature = generateSign(web3, signingData.defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    const owner2Signature = generateSign(web3, signingData.defaultSigningStrategy.APPROVE.data, owner2.privateKey);
    const transactionUserActions = [
      { signingAddress: owner1.walletAddress, signature: owner1Signature },
      { signingAddress: owner2.walletAddress, signature: owner2Signature },
    ];
    const result = await gnosisService.encodeExecTransactionCallData({
      ...data,
      transaction: { metadata },
      transactionUserActions,
      owner: owner2.walletAddress,
    });
    const web3data = result.signingData.defaultSigningStrategy.APPROVE_EXECUTE;
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[4].networkRpcUrl);
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { to: web3data.to, gas: web3data.gasLimit, data: web3data.calldata, gasPrice: 2 * 10 ** 10 },
      owner2.privateKey
    );
    const submittedTransaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    logger.info(`signedTransaction :: ${JSON.stringify(signedTransaction)}`);
    logger.info(`submittedTransaction :: ${JSON.stringify(submittedTransaction)}`);
    const { transactionHash } = submittedTransaction;
    logger.info(`Transaction Hash :: ${transactionHash}`);
  });

  it('Capture transaction hash after safe creation', async () => {
    const web3 = infra('web3');
    const transactionEntityActionLogService = services('transactionEntityActionLogService');
    const transactionHashService = services('transactionHashService');
    const accountService = services('accountService');
    const accountRepository = repositories('accountRepository');
    const account = await accountRepository.findAllBy(['id'], {});
    const accountId = account[0].id;
    const transactionAction = await transactionEntityActionLogService.findTransactionActionById(accountId);
    // backend
    const {
      metadata: {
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
      gasPrice: 2 * 10 ** 12,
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

  it('Binance Transaction Fee', async () => {
    const web3 = infra('web3');
    const networkId = 56;
    const transactionHash = '0x1271df413df4e8a42595ee7e30ae3bc33cd9dac1307a676319bcf2c26970b850';
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const { gasPrice } = await web3RpcInstance.eth.getTransaction(transactionHash);
    const { gasUsed } = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
    logger.info(`Gas Used ${(gasPrice * gasUsed) / 10 ** 18}`);
  });

  it('Arbitrum Transaction Fee', async () => {
    const web3 = infra('web3');
    const networkId = 42161;
    const transactionHash = '0x5afcdcdea5dc36b4d22a0210a6e45d2f59d8e0776931519b17f7ee04628afc17';
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const { effectiveGasPrice, gasUsed } = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
    logger.info(`Gas Used ${(effectiveGasPrice * gasUsed) / 10 ** 18}`);
  });

  it('Optimism Transaction Fee', async () => {
    const web3 = infra('web3');
    const networkId = 10;
    const transactionHash = '0xfeae03b933967fc16a1b20baaf2ad4d29a941749990527993d82f4176a85dcd3';
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const transactionResponse = await web3RpcInstance.eth.getTransaction(transactionHash);
    const transactionReceiptResponse = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
    const { gasPrice } = transactionResponse;
    const { l1FeeScalar, l1GasPrice, l1GasUsed, gasUsed } = transactionReceiptResponse;
    console.log(gasPrice / 10 ** 18, gasUsed, parseInt(l1GasPrice, 16), parseInt(l1GasUsed, 16), l1FeeScalar);
    console.log(((gasPrice / 10 ** 18) ** gasUsed + parseInt(l1GasPrice, 16) * parseInt(l1GasUsed, 16) * l1FeeScalar) / 10 ** 18);
  });
});
