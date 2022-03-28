const { define } = require('src/containerHelper');

module.exports = define('transactionHistoryService', ({ logger, zapperApiIntegrationService, transactionUtilService }) => {
  const pullTransactionHistoryBySafeAddress = async (safeAddress, networkId) => {
    const { transactionTransformerList: transactionHistory, tokenAddresses } = await zapperApiIntegrationService.getTransactionHistory(
      safeAddress,
      networkId
    );
    const hashList = transactionHistory.map((transaction) => transaction.transactionHash);
    const transactionHashes = await transactionUtilService.getAllTransactionHash(hashList);
    for (const transaction of transactionHistory) {
      if (transactionHashes.includes(transaction.transactionHash)) {
        logger.info(`Transaction Hash already captured :: ${transaction.transactionHash}`);
        continue;
      }
      console.log(JSON.stringify(transaction));
    }
  };

  return { pullTransactionHistoryBySafeAddress };
});
