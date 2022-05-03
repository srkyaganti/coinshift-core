const { services, logger } = require('../factory');

describe('Integrations', () => {
  it('Transaction history', async () => {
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
    const safeAddress = '0x1351F258e2904072578Df3A66CA0B9e46D0Cd9b6';
    const results = await transactionHistoryService.pullTransactionHistoryBySafeAddress({ accountAddress: safeAddress });
    logger.info(JSON.stringify(results));
  });
});
