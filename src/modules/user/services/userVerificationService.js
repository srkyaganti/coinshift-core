const { define } = require('src/containerHelper');

module.exports = define(
  'userVerificationService',
  ({ userCodeRepository, date, utils, logger, CustomError, constants: { SIGNATURE_VERIFICATION_FAILED, TOKEN_EXPIRY }, web3 }) => {
    const generateRandomStringForVerification = async () => {
      const nanoId = utils.nanoId();
      const signinKey = { code: `Please sign this message to verify your wallet address. [${nanoId}]` };
      await userCodeRepository.create(signinKey);
      return signinKey.code;
    };

    const verifySignature = async (data) => {
      const { signature, walletAddress, message } = data;
      const code = message;
      // let plainMessage = utils.htmlToText(message.trim());
      // plainMessage = plainMessage.match(/\[(.*?)\]/);
      // const code = plainMessage && plainMessage[1];
      let codeInstance = await userCodeRepository.findBy(['isActive', 'createdAt'], { code });
      if (!codeInstance) {
        throw new CustomError(SIGNATURE_VERIFICATION_FAILED.code, SIGNATURE_VERIFICATION_FAILED.status, 'Please generate code first');
      }
      codeInstance = codeInstance.get({ plain: true });
      if (!codeInstance.isActive) {
        await userCodeRepository.update(code);
        throw new CustomError(SIGNATURE_VERIFICATION_FAILED.code, SIGNATURE_VERIFICATION_FAILED.status, 'Code expired');
      }
      const codeGenerationDateTime = date.addSecondsToCurrentTime(TOKEN_EXPIRY.VERIFICATION, codeInstance.createdAt);
      const currentDateTime = date.currentMomentDateTime();
      if (date.isAfter(currentDateTime, codeGenerationDateTime)) {
        await userCodeRepository.update(code);
        throw new CustomError(SIGNATURE_VERIFICATION_FAILED.code, SIGNATURE_VERIFICATION_FAILED.status, 'Code expired');
      }
      try {
        const address = web3.verify(code, signature);
        console.log('vikram *** ', walletAddress, address);
        return walletAddress.toLowerCase() === address.toLowerCase();
      } catch (error) {
        logger.error('Error in verifying signature', error);
        throw new CustomError(SIGNATURE_VERIFICATION_FAILED.code, SIGNATURE_VERIFICATION_FAILED.status, error.message);
      }
    };

    return {
      generateRandomStringForVerification,
      verifySignature,
    };
  }
);
