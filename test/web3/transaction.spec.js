const { services, logger, infra, config, gnosisAssets } = require('../factory');

describe('Transaction', () => {
  it('Create Safe Call data', async () => {
    const web3 = infra('web3');
    const localNetworkId = 999;
    const gnosisService = services('gnosisService');
    const user1PrivateKey = '0x3db0b9bda7087d0ca07e3df1ea26c8d800c8ebc09dc5065390b71a00df3efcf5';
    const [threshold, networkId, ownerAddresses] = [
      '2',
      `${localNetworkId}`,
      ['0x5566206533408Aed72Fe1EFe9966242fc5E4D0aD', '0x2d534b9B9385D26B4dE6b8509Db41AFdBE40667d'],
    ];
    const signinStrategy = await gnosisService.createSafeCallData({ threshold, networkId, ownerAddresses });
    logger.info(`CallData is ${JSON.stringify(signinStrategy)}`);
    const to = gnosisAssets.latest.multiSend.networkAddresses[localNetworkId];
    const tx = { to, data: signinStrategy.defaultSigningStrategy.defaultAction.callData, value: 0, gas: 2250000, gasPrice: 2 * 10 ** 9 };
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[localNetworkId].networkRpcUrl);
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(tx, user1PrivateKey);
    const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    const { transactionHash } = transaction;
    console.log(transactionHash);
  });

  const generateSign = (web3, transactionData, privateKey) => {
    const web3signature = web3.sign(transactionData, privateKey);
    const { signature } = web3signature;
    let sigV = parseInt(signature.slice(-2), 16);
    console.log(sigV);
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
    const owner1 = {
      privateKey: '2a43430e853717b60f996cfc5fd565e9c67fcf77394c783f92f244bb4495c41c',
      walletAddress: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9',
    };
    const owner2 = {
      privateKey: 'REDACTED',
      walletAddress: '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f',
    };
    const gnosisService = services('gnosisService');
    const data = {
      operations: [
        { type: 'TRANSFER', to: owner1.walletAddress, amount: 100, token: { address: '0xc3dbf84abb494ce5199d5d4d815b10ec29529ff8', decimal: 18 } },
        { type: 'TRANSFER', to: owner2.walletAddress, amount: 1, token: { address: '0x0000000000000000000000000000000000000000', decimal: 18 } },
      ],
      networkId: 4,
      safeAddress: '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df',
    };
    const { metadata, signingData } = await gnosisService.encodeTransactionActionsSignatureData(data);
    const owner1Signature = generateSign(web3, signingData.defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    const owner2Signature = generateSign(web3, signingData.defaultSigningStrategy.APPROVE.data, owner2.privateKey);
    const transactionUserActions = [
      { signingAddress: owner1.walletAddress, signature: owner1Signature },
      { signingAddress: owner2.walletAddress, signature: owner2Signature },
    ];
    const result = await gnosisService.encodeExecTransactionCallData({
      networkId: data.networkId,
      safeAddress: data.safeAddress,
      transaction: { metadata },
      transactionUserActions,
      owner: [owner1.walletAddress, owner2.walletAddress],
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
    console.log(transactionHash);
  });
});
