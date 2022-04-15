const { services, logger } = require('../factory');

describe('Integrations', () => {
  it('Transaction history', async () => {
    const zapperApiIntegrationService = services('zapperApiIntegrationService');
    const safeAddress = '0x68A99f89E475a078645f4BAC491360aFe255Dff1';
    const networkId = 1;
    const results = await zapperApiIntegrationService.getTransactionHistory(safeAddress, networkId);
    logger.info(JSON.stringify(results));
  });
});
