const { expect } = require('chai');
const { services } = require('../factory');

describe('Account Balance', () => {
  it('Get Account balance', async () => {
    const testAccount = '0x62C236eDf6310a0298e54CCA8D6fa6a0cBF9B324';
    const tokenBalanceService = services('tokenBalanceService');
    const result = await tokenBalanceService.getAccountBalances({
      accounts: [testAccount],
      networkType: 'evm',
    });
    console.log(JSON.stringify(result));
    expect(Object.keys(result)[0]).to.eq(testAccount);
  });
});
