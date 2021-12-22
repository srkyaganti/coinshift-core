const { define } = require("../../../containerHelper");

module.exports = define(
  "userVerificationService",
  ({
    jwt,
    utils,
    config,
  }) => {
    const generateRandomStringForVerification = () => {
      const uuid = utils.getUUID()
      const payload = {
        signin: uuid
      }
      const token = jwt.signin(payload, config.secretKey, { expiresIn:  120 }) // in seconds
      return token
    };

    return {
      generateRandomStringForVerification
    };
  }
);
