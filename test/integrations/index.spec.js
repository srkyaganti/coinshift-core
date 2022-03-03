const { expect } = require('chai');
const { services, logger, infra } = require('../factory');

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

  it('Generate Owner Three auth token', async () => {
    const userService = services('userService');
    const organisationService = services('organisationService');
    const userOrganisationService = services('userOrganisationService');
    const walletAddress = '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f';
    let user = await userService.findUserByWalletAddress(walletAddress);
    user = user.get({ plain: true });
    const userId = user?.id;
    const userInfo = await userService.findUserByUserId(userId);
    const org = await organisationService.findAllOrgByName(['COINSHIFT']);
    const organisationSlug = org[0]?.slug;
    const orgToken = await userOrganisationService.getUserOrgDetails({ user: { id: userId, userId, ...userInfo }, organisationSlug });
    logger.info(`Organisation Token :: ${JSON.stringify(orgToken)}`);
  });
});
