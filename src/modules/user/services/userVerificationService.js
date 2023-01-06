const { define } = require('src/containerHelper');

module.exports = define(
  'userVerificationService',
  ({ userCodeRepository, date, utils, logger, CustomError, constants: { SIGNATURE_VERIFICATION_FAILED, TOKEN_EXPIRY }, web3, config }) => {
    const generateRandomStringForVerification = async (walletAddress) => {
      const checkSummedWalletAddress = web3.toCheckSum(walletAddress);
      const nanoId = utils.nanoId();
      const signinKey = `${
        config.signingMessageConfig.domain
      } wants you to sign in with your account:\n${checkSummedWalletAddress}\n\nWelcome to Coinshift V2. Please sign to verify that you are the owner of this address.\n\nURI: ${
        config.signingMessageConfig.uri
      }\nVersion: ${config.signingMessageConfig.version}\nNonce: ${nanoId}\nIssued At: ${new Date().toISOString()}`;
      await userCodeRepository.create({ code: nanoId });
      return signinKey;
    };

    const verifySignature = async (data) => {
      const { signature, walletAddress, message } = data;
      let code = message.match(/Nonce: (.*)/);
      if (code) {
        logger.debug(`extracted_token: ${code[1]}`);
        // eslint-disable-next-line prefer-destructuring
        code = code[1];
      }
      let codeInstance = await userCodeRepository.findBy(['isActive', 'createdAt'], { code });
      if (!codeInstance) {
        throw new CustomError(SIGNATURE_VERIFICATION_FAILED.code, SIGNATURE_VERIFICATION_FAILED.status, 'Please generate SigninKey first');
      }
      codeInstance = codeInstance.get({ plain: true });
      if (!codeInstance.isActive) {
        await userCodeRepository.update(code);
        throw new CustomError(SIGNATURE_VERIFICATION_FAILED.code, SIGNATURE_VERIFICATION_FAILED.status, 'SigninKey expired');
      }
      const codeGenerationDateTime = date.addSecondsToCurrentTime(TOKEN_EXPIRY.VERIFICATION, codeInstance.createdAt);
      const currentDateTime = date.currentMomentDateTime();
      if (date.isAfter(currentDateTime, codeGenerationDateTime)) {
        await userCodeRepository.update(code);
        throw new CustomError(SIGNATURE_VERIFICATION_FAILED.code, SIGNATURE_VERIFICATION_FAILED.status, 'SigninKey expired');
      }
      try {
        const address = web3.verify(message, signature);
        return walletAddress.toLowerCase() === address.toLowerCase();
      } catch (error) {
        logger.error('Error in verifying signature', error);
        throw new CustomError(SIGNATURE_VERIFICATION_FAILED.code, SIGNATURE_VERIFICATION_FAILED.status, error.message);
      }
    };

    return { generateRandomStringForVerification, verifySignature };
  }
);
