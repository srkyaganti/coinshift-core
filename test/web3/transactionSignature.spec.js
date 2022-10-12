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
    const networkId = 137;
    const owner = {
      privateKey: 'REDACTED',
      walletAddress: '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f',
    };
    const metadata = {
      to: gnosisAssets.latest.multiSend.networkAddresses[networkId],
      value: 0,
      operation: 1, // DELEGATECALL
      gasPrice: 0,
      baseGas: 0,
      gasToken: constants.ZERO_ADDRESS,
      refundReceiver: constants.COINSHIFT_ADDRESS,
      safeTxGas: 40000,
      nonce: 301, // hardcode for now
      data: web3.web3.utils.fromAscii('vikram'), // hardcode for now, approve data or reject data
    };
    const signingTypedData = await signingService.eip712Signer({
      accountAddress,
      networkId,
      gnosisSafeVersionAbi,
      metadata,
      walletAddress: owner.walletAddress,
    });
    // const signingData = web3.eipGenerateSigningMessage(signingTypedData);
    logger.info(`signingTypedData :: ${signingTypedData} for walletAddress :: ${owner.walletAddress}`);
    const signature = web3.eipSign(signingTypedData, owner.privateKey);
    const recoveredAddress = web3.eipVerify(signature, signingTypedData);
    logger.info(`recoveredAddress :: ${recoveredAddress}`);
  });
});
