const { define } = require("../../../containerHelper");
const logger = require("../../../infra/logger/logger");

module.exports = define(
  "userVerificationService",
  ({
    jwt,
    utils,
    config,
    logger,
    CustomError,
    constants,
    web3
  }) => {
    const generateRandomStringForVerification = () => {
      const uuid = utils.getUUID()
      const payload = {
        signin: uuid
      }
      const token = jwt.signin(payload, config.secretKey, { expiresIn:  120 }) // in seconds
      return token
    };

    const verifySignature = (data) => {
      // decrypt signature with public key and get signin key
      let { signature, publicKey, message } = data
      try {
        const address = web3.verify(message, signature)
        jwt.verify(message, config.secretKey)
        if(publicKey !== address) {
          return false
        }
        return true
      } catch (error) {
        logger.error('Error in verifying signature', error)
        throw new CustomError(
          constants.RUNTIME_ERROR.code,
          constants.RUNTIME_ERROR.status,
          error.message
        );
      }
    };

    return {
      generateRandomStringForVerification,
      verifySignature
    };
  }
);
