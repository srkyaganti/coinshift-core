const { services } = require('../factory');

describe('Integrations', () => {
  it('Transaction history', async () => {
    const zapperApiIntegrationService = services('zapperApiIntegrationService');
    const safeAddress = '0x040F8Dc0A43f77559B4bAF66738513E9330de7F0';
    const networkId = 1;
    const results = await zapperApiIntegrationService.getTransactionHistory(safeAddress, networkId);
    console.log(JSON.stringify(results));
  });
});
