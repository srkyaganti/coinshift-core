const { expect } = require('chai');
const { services } = require('../factory');

describe('Account Balance', () => {
  it('Get Account balance', async () => {
    const testAccount = '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9';
    const tokenBalanceService = services('tokenBalanceService');
    const result = await tokenBalanceService.getAccountBalances({
      accounts: [testAccount],
      networkType: 'evm',
    });
    expect(Object.keys(result)[0]).to.eq(testAccount);
  });
});
