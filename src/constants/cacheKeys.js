module.exports = {
  tokenPrices: (networkId) => `TOKEN_PRICES_${networkId}`,
  permissions: (roleId) => `PERMISSIONS_${roleId}`,
  userInfo: (userId) => `USERINFO_${userId}`,
  tokensInfo: (networkId) => `TOKENS_INFO_${networkId}`,
  safeOwnersBlockchain: (walletAddress) => `SAFE_BLOCKCHAIN_${walletAddress}`,
  safeBalance: (accountAddress, networkId) => `SAFE_BALANCE_${accountAddress}_${networkId}`,
  historicPrice: (sourceId, timestamp) => `HISTORIC_PRICE_${sourceId}_${timestamp}`,
  transactionTimeline: (safeAddress, networkId) => `TRANSACTION_TIMELINE_${safeAddress}_${networkId}`,
};
