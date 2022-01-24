const { define } = require('src/containerHelper');

module.exports = define(
  'userVerificationService',
  ({ jwt, utils, config, logger, CustomError, constants, web3 }) => {
    const generateRandomStringForVerification = () => {
      const uuid = utils.getUUID();
      const payload = {
        signin: uuid,
      };
      return jwt.signin(payload, config.verificationSecretKey, {
        expiresIn: constants.VERIFICATION_TOKEN_EXPIRY,
      }); // in seconds
    };

    const verifySignature = (data) => {
      const { signature, publicKey, message } = data;
      try {
        const address = web3.verify(message, signature);
        jwt.verify(message, config.secretKey);
        return publicKey === address;
      } catch (error) {
        logger.error('Error in verifying signature', error);
        throw new CustomError(
          constants.SIGNATURE_VERIFICATION_FAILED.code,
          constants.SIGNATURE_VERIFICATION_FAILED.status,
          error.message
        );
      }
    };

    return {
      generateRandomStringForVerification,
      verifySignature,
    };
  }
);
