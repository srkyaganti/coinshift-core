const { expect } = require('chai');
const { services, logger, infra, config } = require('../factory');
const gnosisSafeL2V130 = require('../../src/modules/blockchain/services/evm/gnosis/assets/v1.3.0/gnosis_safe_l2.json');

describe('Verification Step', () => {
  it('Owners Should return true', async () => {
    const userVerificationService = services('userVerificationService');
    const web3 = infra('web3');
    // Use your own wallet public private keys
    const wallets = [
      { privateKey: 'e921cfa688557c1efc23bfbbffad98cda3a5c80588b582575a8b57f0c543f926', walletAddress: '0x3F4b530459CCeFDb26E37e8fc6338e1DCbdDc447' },
      { privateKey: '2a43430e853717b60f996cfc5fd565e9c67fcf77394c783f92f244bb4495c41c', walletAddress: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9' },
      { privateKey: 'REDACTED', walletAddress: '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f' },
    ];
    for (const wallet of wallets) {
      const { privateKey, walletAddress } = wallet;
      // Generate signing key
      const uniqueString = await userVerificationService.generateRandomStringForVerification();

      // Generate new signing key from FE using wallet address
      const signature = web3.sign(uniqueString, privateKey);
      logger.info(`signature :: ${JSON.stringify(signature)} for walletAddress :: ${walletAddress}`);
      // Verify new signing key with wallet address
      const verify = await userVerificationService.verifySignature({ signature: signature.signature, walletAddress, message: uniqueString });
      expect(verify).to.eq(true);
    }
  });

  it('Generate auth token', async () => {
    const web3 = infra('web3');
    const userService = services('userService');
    const userVerificationService = services('userVerificationService');
    const walletAddress = '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f';
    const uniqueString = await userVerificationService.generateRandomStringForVerification();
    // Generate new signing key from FE using wallet address
    const signature = web3.sign(uniqueString, 'REDACTED');
    logger.info(`signature :: ${JSON.stringify(signature)} for walletAddress :: ${walletAddress}`);
    const token = await userService.login({ walletAddress, signature: signature.signature, signinKey: uniqueString });
    logger.info(`User Token :: ${token}`);
  });
});

describe('Safe Address operations', () => {
  it('Safe Address validation Pass case', async () => {
    const body = {
      safeAddress: '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df',
      networkId: 4,
    };
    const gnosisService = services('gnosisService');
    const response = await gnosisService.validateSafeAddress({ safeAdressesToValidate: [body] });
    console.log(response);
  });

  it('Safe Address validation Failed case', async () => {
    const body = {
      safeAddress: 'rin:0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df',
      networkId: 4,
    };
    const gnosisService = services('gnosisService');
    const response = await gnosisService.validateSafeAddress({ safeAdressesToValidate: [body] });
    // TODO: //KAMLESH
    // {
    //   'safeAddress': ''
    //   'networkId': ''
    //   'status': true
    // }
  });

  it('Safe Address ens check', async () => {
    const web3 = infra('web3');
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[4].networkRpcUrl);
    console.log(await web3RpcInstance.eth.ens.getAddress('ethereum.eth'));
  });

  it('Get account Address nonce', async () => {
    const web3 = infra('web3');
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[4].networkRpcUrl);
    const gnosisSafeVersionContract = new web3RpcInstance.eth.Contract(gnosisSafeL2V130.abi, '0x62C236eDf6310a0298e54CCA8D6fa6a0cBF9B324');
    logger.info(await gnosisSafeVersionContract.methods.nonce().call());
  });

  it('Wallet Address Checksum', async () => {
    const web3 = infra('web3');
    const walletAddress = '0x5222318905891ae154c3fa5437830caa86be5499';
    logger.info(web3.toCheckSum(walletAddress));
  });

  it('get max nonce', async () => {
    const transactionUtilService = services('transactionUtilService');
    const data = {
      account: {
        id: '7b5b4e17-b78e-4f1f-9727-23ac5de67444',
        accountAddress: '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df',
      },
      networkId: 4,
    };
    const transactionNonce = await transactionUtilService.getTransactionNonce(data);
    logger.info(transactionNonce);
  });

  it('get pending transactions', async () => {
    const web3 = infra('web3');
    const safeAddress = '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df';
    const web3RpcInstance = web3.getWsWeb3Instance(config.networks[4].wsUrl);
    console.log(
      await web3RpcInstance.eth
        .subscribe('pendingTransactions', (error) => {
          if (error) console.log(error);
        })
        .on('data', async (transaction) => {
          const results = await web3RpcInstance.eth.getTransaction(transaction);
          if (results.from === '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9' || results.to === '0xc3dbf84abb494ce5199d5d4d815b10ec29529ff8') {
            logger.info(`results :: ${JSON.stringify(results)}`);
          }
        })
    );
  });

  it.only('Check safe network', async () => {
    const web3 = infra('web3');
    const safeAddress = '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df';
    const networkId = 1;
    const gnosisService = services('gnosisService');
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const gnosisSafeVersionContract = new web3RpcInstance.eth.Contract(gnosisSafeL2V130.abi, safeAddress);
    console.log(await gnosisSafeVersionContract.methods.getChainId().call());
  });
});
