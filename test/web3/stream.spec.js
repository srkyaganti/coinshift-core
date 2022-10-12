const {
  config,
  infra,
  repositories,
  services,
  logger,
  abis: {
    evm: { superfluidHost, constantFlowAgreement, superToken: superTokenAbi },
  },
} = require('../factory');

const generateSign = (web3, transactionData, privateKey) => {
  const web3signature = web3.sign(transactionData, privateKey);
  const { signature } = web3signature;
  let sigV = parseInt(signature.slice(-2), 16);
  (sigV === 0 || sigV === 1) && (sigV += 31);
  (sigV === 27 || sigV === 28) && (sigV += 4);
  return signature.slice(0, -2) + sigV.toString(16);
};

describe('Superfluid test case', () => {
  const hostABI = superfluidHost;
  const cfaABI = constantFlowAgreement;
  const web3 = infra('web3');
  const networkId = 137;
  const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
  // create contract instances for each of these
  const hostAddress = '0xeD5B5b32110c3Ded02a07c8b8e97513FAfb883B6';
  const cfaAddress = '0xF4C5310E51F6079F601a5fb7120bC72a70b96e2A';
  const fDAIx = '0x745861aed1eee363b4aaa5f1994be40b1e05ff90';
  const RECEIVER_ADDRESS = '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9';
  const _sender = '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f';
  const _senderPrivateKey = 'REDACTED';

  const host = new web3RpcInstance.eth.Contract(hostABI, hostAddress);
  const cfa = new web3RpcInstance.eth.Contract(cfaABI, cfaAddress);

  describe('EOA start stream stop stream', () => {
    it('start flow', async () => {
      // const userData = web3.web3.eth.abi.encodeParameter('string', 'HODL BTC');
      const nonce = await web3RpcInstance.eth.getTransactionCount(_sender, 'latest'); // nonce starts counting from 0

      const cfaTx = await cfa.methods
        .createFlow(
          fDAIx,
          // _sender,
          RECEIVER_ADDRESS,
          '385802469135',
          '0x'
        )
        .encodeABI();

      const txData = await host.methods.callAgreement(cfaAddress, cfaTx, '0x').encodeABI();

      const tx = {
        to: hostAddress,
        gas: 2250000,
        gasPrice: 2 * 10 ** 9,
        nonce,
        data: txData,
      };
      const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(tx, _senderPrivateKey);
      const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
      const { transactionHash } = transaction;
      console.log(transactionHash);
    });

    it('stop flow', async () => {
      const nonce = await web3RpcInstance.eth.getTransactionCount(_sender, 'latest'); // nonce starts counting from 0

      const cfaTx = await cfa.methods.deleteFlow(fDAIx, _sender, RECEIVER_ADDRESS, '0x').encodeABI();

      const txData = await host.methods.callAgreement(cfaAddress, cfaTx, '0x').encodeABI();

      const tx = {
        to: hostAddress,
        gas: 2250000,
        gasPrice: 2 * 10 ** 9,
        nonce,
        data: txData,
      };
      const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(tx, _senderPrivateKey);
      const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
      const { transactionHash } = transaction;
      console.log(transactionHash);
    });

    it('Get netflow', async () => {
      const netflow = await cfa.methods.getNetFlow(fDAIx, '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df').call();
      console.log('netflow :: ', netflow);
    });

    it('Get Account flow outgoing', async () => {
      const netflow = await cfa.methods.getAccountFlowInfo(fDAIx, '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df').call();
      console.log('outgoing flow :: ', netflow);
    });

    it('Get Supertoken balance of account', async () => {
      const superTokenContract = new web3RpcInstance.eth.Contract(superTokenAbi, fDAIx);
      console.log('balance in wei unit:: ', await superTokenContract.methods.balanceOf('0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df').call());
    });

    it('Get Streamed so far amount', async () => {
      const result = await cfa.methods
        .getFlow(fDAIx, '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df', '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f')
        .call();
      const streamSoFar = ((Date.now() - new Date(Number(result.timestamp) * 1000).getTime()) / 10000) * Number(result.flowRate);
      console.log('streamedAmount in eth :: ', streamSoFar / 10 ** 18);
    });
  });

  describe('MultiSig start stream stop stream', async () => {
    it('start flow', async () => {
      const accountRepository = repositories('accountRepository');
      const organisationService = services('organisationService');
      const owner1 = {
        privateKey: 'REDACTED',
        walletAddress: '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f',
      };
      const owner2 = {
        privateKey: '2a43430e853717b60f996cfc5fd565e9c67fcf77394c783f92f244bb4495c41c',
        walletAddress: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9',
      };
      const accountObj = await accountRepository.findAllBy(['id', 'accountAddress'], {
        accountAddress: '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df',
      });
      const organisationArr = await organisationService.findAllOrgByName(['COINSHIFT']);
      const gnosisService = services('gnosisService');
      const data = {
        operations: [
          {
            type: 'SUPER_TOKEN_OUTGOING_STREAM',
            to: owner1.walletAddress,
            amount: 1,
            flowRate: 385800400, // parseInt((1 / (30 * 24 * 60 * 60)) * 10 ** 18, 10),
            interval: 'month',
            token: { address: '0x15F0Ca26781C3852f8166eD2ebce5D18265cceb7', decimal: 18 },
          },
        ],
        networkId: 4,
        safeAddress: web3.toCheckSum('0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df'),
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
      const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
        { to: web3data.to, gas: web3data.gasLimit * 10, data: web3data.calldata, gasPrice: 2 * 10 ** 10 },
        owner2.privateKey
      );
      const submittedTransaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
      logger.info(`signedTransaction :: ${JSON.stringify(signedTransaction)}`);
      logger.info(`submittedTransaction :: ${JSON.stringify(submittedTransaction)}`);
      const { transactionHash } = submittedTransaction;
      logger.info(`Transaction Hash :: ${transactionHash}`);
    });
  });

  it('update flow', async () => {
    const accountRepository = repositories('accountRepository');
    const organisationService = services('organisationService');
    const owner1 = {
      privateKey: 'REDACTED',
      walletAddress: '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f',
    };
    const owner2 = {
      privateKey: '2a43430e853717b60f996cfc5fd565e9c67fcf77394c783f92f244bb4495c41c',
      walletAddress: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9',
    };
    const accountObj = await accountRepository.findAllBy(['id', 'accountAddress'], {
      accountAddress: '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df',
    });
    const organisationArr = await organisationService.findAllOrgByName(['COINSHIFT']);
    const gnosisService = services('gnosisService');
    const data = {
      operations: [
        {
          type: 'SUPER_TOKEN_OUTGOING_STREAM',
          to: owner1.walletAddress,
          amount: 1,
          flowRate: 385800400,
          interval: 'month',
          token: { address: '0x15F0Ca26781C3852f8166eD2ebce5D18265cceb7', decimal: 18 },
        },
      ],
      networkId: 4,
      safeAddress: web3.toCheckSum('0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df'),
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
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { to: web3data.to, gas: web3data.gasLimit * 10, data: web3data.calldata, gasPrice: 2 * 10 ** 11 },
      owner2.privateKey
    );
    const submittedTransaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    logger.info(`signedTransaction :: ${JSON.stringify(signedTransaction)}`);
    logger.info(`submittedTransaction :: ${JSON.stringify(submittedTransaction)}`);
    const { transactionHash } = submittedTransaction;
    logger.info(`Transaction Hash :: ${transactionHash}`);
  });

  it('stop flow', async () => {
    const accountRepository = repositories('accountRepository');
    const organisationService = services('organisationService');
    const owner1 = {
      privateKey: 'REDACTED',
      walletAddress: '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f',
    };
    const owner2 = {
      privateKey: '2a43430e853717b60f996cfc5fd565e9c67fcf77394c783f92f244bb4495c41c',
      walletAddress: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9',
    };
    const accountObj = await accountRepository.findAllBy(['id', 'accountAddress'], {
      accountAddress: '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df',
    });
    const organisationArr = await organisationService.findAllOrgByName(['COINSHIFT']);
    const gnosisService = services('gnosisService');
    const data = {
      operations: [
        {
          type: 'SUPER_TOKEN_OUTGOING_STREAM',
          to: owner1.walletAddress,
          token: { address: '0x15F0Ca26781C3852f8166eD2ebce5D18265cceb7', decimal: 18 },
        },
      ],
      networkId: 4,
      safeAddress: web3.toCheckSum('0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df'),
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
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { to: web3data.to, gas: web3data.gasLimit * 10, data: web3data.calldata, gasPrice: 2 * 10 ** 11 },
      owner2.privateKey
    );
    const submittedTransaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    logger.info(`signedTransaction :: ${JSON.stringify(signedTransaction)}`);
    logger.info(`submittedTransaction :: ${JSON.stringify(submittedTransaction)}`);
    const { transactionHash } = submittedTransaction;
    logger.info(`Transaction Hash :: ${transactionHash}`);
  });
});
