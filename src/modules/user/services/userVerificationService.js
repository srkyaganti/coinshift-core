const { define } = require('src/containerHelper');

module.exports = define('userVerificationService', ({ userCodeRepository, date, jwt, utils, config, logger, CustomError, constants, web3 }) => {
  const generateRandomStringForVerification = async () => {
    const nanoId = utils.nanoId();
    const shortString = { code: nanoId };
    await userCodeRepository.create(shortString);
    return shortString.code;
  };

  const verifySignature = async (data) => {
    const { signature, publicKey, message } = data;

    let codeInstance = await userCodeRepository.findBy(['isActive', 'createdAt'], { code: message });
    if (!codeInstance) {
      throw new CustomError(
        constants.SIGNATURE_VERIFICATION_FAILED.code,
        constants.SIGNATURE_VERIFICATION_FAILED.status,
        'Please generate code first'
      );
    }
    codeInstance = codeInstance.get({ plain: true });
    if (!codeInstance.isActive) {
      throw new CustomError(constants.SIGNATURE_VERIFICATION_FAILED.code, constants.SIGNATURE_VERIFICATION_FAILED.status, 'Code expired');
    }
    const codeGenerationDateTime = date.addSecondsToCurrentTime(constants.VERIFICATION_TOKEN_EXPIRY, codeInstance.createdAt);
    const currentDateTime = date.currentMomentDateTime();
    if (date.isAfter(currentDateTime, codeGenerationDateTime)) {
      throw new CustomError(constants.SIGNATURE_VERIFICATION_FAILED.code, constants.SIGNATURE_VERIFICATION_FAILED.status, 'Code expired');
    }
    try {
      const address = web3.verify(message, signature);
      return publicKey === address;
    } catch (error) {
      logger.error('Error in verifying signature', error);
      throw new CustomError(constants.SIGNATURE_VERIFICATION_FAILED.code, constants.SIGNATURE_VERIFICATION_FAILED.status, error.message);
    }
  };

  return {
    generateRandomStringForVerification,
    verifySignature,
  };
});
