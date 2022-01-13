const { expect } = require('chai');
const { services } = require('../factory');

describe('Account Balance', () => {
  it('Get Account balance', async () => {
    const testAccount = '0x424a05579b66d8d83d9584d1bf276e79b4eb5c1f';
    const tokenBalanceService = services('tokenBalanceService');
    const result = await tokenBalanceService.getAccountBalances({
      accounts: [testAccount],
      networkType: 'evm',
    });
    expect(Object.keys(result)[0]).to.eq(testAccount);
  });
});
