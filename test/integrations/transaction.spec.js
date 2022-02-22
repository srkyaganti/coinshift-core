const { expect } = require('chai');
const { services, logger, infra } = require('../factory');

describe('Transaction', () => {
  it('Create Safe Call data', async () => {
    const userVerificationService = services('gnosisService');
    const web3 = infra('web3');
    // Use your own wallet public private keys
    const privateKey = 'e921cfa688557c1efc23bfbbffad98cda3a5c80588b582575a8b57f0c543f926';
    const walletAddress = '0x3F4b530459CCeFDb26E37e8fc6338e1DCbdDc447';

    // Generate signing key
    const uniqueString = await userVerificationService.generateRandomStringForVerification();

    // Generate new signing key from FE using wallet address
    const signature = web3.sign(uniqueString, privateKey);
    logger.info(`signature :: ${JSON.stringify(signature)}`);
    // Verify new signing key with wallet address
    const verify = await userVerificationService.verifySignature({ signature: signature.signature, walletAddress, message: uniqueString });
    expect(verify).to.eq(true);
  });
});
