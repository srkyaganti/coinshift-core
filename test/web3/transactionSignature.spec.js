const { services, web3, logger, constants, gnosisAssets } = require('../factory');

describe('Transaction Signature', () => {
  const gnosisSafeVersionAbi = [
    {
      constant: true,
      inputs: [],
      name: 'VERSION',
      outputs: [{ name: '', type: 'string' }],
      payable: false,
      stateMutability: 'view',
      type: 'function',
    },
  ];
  it('Get safe EIP 712 signature', async () => {
    const signingService = services('signingService');
    const accountAddress = '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df';
    const networkId = 4;
    const owner = {
      privateKey: 'e921cfa688557c1efc23bfbbffad98cda3a5c80588b582575a8b57f0c543f926',
      walletAddress: '0x3F4b530459CCeFDb26E37e8fc6338e1DCbdDc447',
    };
    const metadata = {
      to: gnosisAssets.latest.multiSend.networkAddresses[networkId],
      value: 0,
      operation: 1, // DELEGATECALL
      gasPrice: 0,
      baseGas: 0,
      gasToken: constants.ZERO_ADDRESS,
      refundReceiver: constants.ZERO_ADDRESS,
      safeTxGas: 40000,
      nonce: 301, // hardcode for now
      data: 'vikram', // hardcode for now, approve data or reject data
    };
    const signingTypedData = await signingService.eip712Signer({ accountAddress, networkId, gnosisSafeVersionAbi, metadata });
    let signingData = web3.web3.utils.toHex(JSON.stringify(signingTypedData));
    signingData = web3.web3.utils.sha3(JSON.stringify(signingTypedData));
    logger.info(`signingData :: ${JSON.stringify(signingData)} for walletAddress :: ${owner.walletAddress}`);

    const signedHash = web3.eipSign(signingData, owner.privateKey);
    const recoveredAddress = web3.eipRecover(signedHash, signingData);
    logger.info(`recoveredAddress :: ${recoveredAddress}`);
  });
});
