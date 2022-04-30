const { services, logger } = require('../factory');

describe('Integrations', () => {
  it.only('Transaction history', async () => {
    const zapperApiIntegrationService = services('zapperApiIntegrationService');
    const networkTokenService = services('networkTokenService');
    const safeAddress = '0x9E68D31fA10AB3702495c77bB2fb5263975B2625';
    const networkId = 1;
    const networkTokens = await networkTokenService.getTokenMapByNetworkId(networkId);
    const results = await zapperApiIntegrationService.getTransactionHistory(safeAddress, networkId, networkTokens);
    logger.info(JSON.stringify(results));
  });

  it('Web2 Transaction history', async () => {
    const transactionHistoryService = services('transactionHistoryService');
    const safeAddress = '0x68A99f89E475a078645f4BAC491360aFe255Dff1';
    const results = await transactionHistoryService.pullTransactionHistoryBySafeAddress({ accountAddress: safeAddress });
    logger.info(JSON.stringify(results));
  });
});
