const { define } = require('src/containerHelper');

module.exports = define('userUtilService', ({ jwt, config, constants: { USER_TOKEN_EXPIRY } }) => {
  const generateUserToken = (userInfo) => {
    // Add other attributes as and when required
    const payload = {
      id: userInfo.id,
      walletAddress: userInfo.walletAddress,
      organization: { id: userInfo?.organization?.id, name: userInfo?.organization?.name },
      role: { id: userInfo?.role?.roleId, name: userInfo?.role?.roleName },
    };
    return jwt.signin(payload, config.secretKey, {
      expiresIn: USER_TOKEN_EXPIRY,
    });
  };

  return {
    generateUserToken,
  };
});
