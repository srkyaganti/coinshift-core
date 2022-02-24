const { define } = require('src/containerHelper');

module.exports = define('userUtilService', ({ jwt, config, constants: { TOKEN_EXPIRY } }) => {
  const generateUserToken = (userInfo) => {
    // Add other attributes as and when required
    const payload = {
      id: userInfo.id,
      walletAddress: userInfo.walletAddress,
      organisation: { id: userInfo?.organisation?.id, name: userInfo?.organisation?.name },
      role: { id: userInfo?.role?.roleId, name: userInfo?.role?.roleName },
    };
    return jwt.signin(payload, config.secretKey, {
      expiresIn: TOKEN_EXPIRY.USER,
    });
  };

  return {
    generateUserToken,
  };
});
