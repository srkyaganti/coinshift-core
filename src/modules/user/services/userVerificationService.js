const { define } = require('src/containerHelper');

module.exports = define(
  'userVerificationService',
  ({ userCodeRepository, date, utils, logger, CustomError, constants: { SIGNATURE_VERIFICATION_FAILED, TOKEN_EXPIRY }, web3 }) => {
    const text = 'Please sign this message to verify your wallet address. ';

    const generateRandomStringForVerification = async () => {
      const nanoId = utils.nanoId();
      const signinKey = `${text} [${nanoId}]`;
      await userCodeRepository.create({ code: nanoId });
      return signinKey;
    };

    const verifySignature = async (data) => {
      const { signature, walletAddress, message } = data;
      let code = message.match(/\[(.*?)\]/);
      if (code) {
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
