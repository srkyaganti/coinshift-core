const { define } = require('src/containerHelper');

module.exports = define('transactionHistoryService', ({ zapperApiIntegrationService }) => {
  const getTransactionHistoryBySafeAddress = async (safeAddress, networkId) => {
    const transactionHistory = await zapperApiIntegrationService.getTransactionHistory(safeAddress, networkId);
  };
});
