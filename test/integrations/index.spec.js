const { expect } = require('chai');
const { services, infra, logger, utils } = require('../factory');

describe('Verification Step', () => {
  it('Owner One Should return true', async () => {
    const userVerificationService = services('userVerificationService');
    const web3 = infra('web3');
    // Use your own wallet public private keys
    const privateKey = 'e921cfa688557c1efc23bfbbffad98cda3a5c80588b582575a8b57f0c543f926';
    const publicKey = '0x3F4b530459CCeFDb26E37e8fc6338e1DCbdDc447';

    // Generate signing key
    const uniqueString = await userVerificationService.generateRandomStringForVerification();

    const plainMessage = uniqueString.match(/\[(.*?)\]/);
    const code = plainMessage && plainMessage[1];

    // Generate new signing key from FE using wallet address
    const signature = web3.sign(code, privateKey);
    logger.info(`signature :: ${JSON.stringify(signature)}`);
    // Verify new signing key with wallet address
    const verify = await userVerificationService.verifySignature({ signature: signature.signature, publicKey, message: uniqueString });
    expect(verify).to.eq(true);
  });

  it('Owner Two Should also return true', async () => {
    const userVerificationService = services('userVerificationService');
    const web3 = infra('web3');
    // Use your own wallet public private keys
    const privateKey = '2a43430e853717b60f996cfc5fd565e9c67fcf77394c783f92f244bb4495c41c';
    const publicKey = '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9';

    // Generate signing key
    const uniqueString = await userVerificationService.generateRandomStringForVerification();

    // Generate new signing key from FE using wallet address
    const signature = web3.sign(uniqueString, privateKey);
    logger.info(`signature :: ${JSON.stringify(signature)}`);
    // Verify new signing key with wallet address
    const verify = await userVerificationService.verifySignature({ signature: signature.signature, publicKey, message: uniqueString });
    expect(verify).to.eq(true);
  });

  it('Owner Three Should also return true', async () => {
    const userVerificationService = services('userVerificationService');
    const web3 = infra('web3');
    // Use your own wallet public private keys
    const privateKey = 'REDACTED';
    const publicKey = '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f';
    // Generate signing key
    const uniqueString = await userVerificationService.generateRandomStringForVerification();
    // Generate new signing key from FE using wallet address
    const signature = web3.sign(uniqueString, privateKey);
    logger.info(`signature :: ${JSON.stringify(signature)}`);
    // Verify new signing key with wallet address
    const verify = await userVerificationService.verifySignature({ signature: signature.signature, publicKey, message: uniqueString });
    expect(verify).to.eq(true);
  });
});
