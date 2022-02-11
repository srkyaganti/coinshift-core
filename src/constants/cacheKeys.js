module.exports = {
  tokenPrices: () => 'TOKEN_PRICES',
  permissions: (roleId) => `PERMISSIONS_${roleId}`,
  userInfo: (userId) => `USERINFO_${userId}`,
  tokensInfo: (networkId) => `TOKENS_INFO_${networkId}`,
};
