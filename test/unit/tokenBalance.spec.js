const { expect } = require('chai');
const { services, repositories } = require('../factory');

describe('Account Balance', () => {
  it('Get Account balance', async () => {
    const accountRepository = repositories('accountRepository');
    const account = await accountRepository.findBy(['accountAddress'], { networkId: 4 });
    const testAccount = account?.accountAddress;
    const tokenBalanceService = services('tokenBalanceService');
    const result = await tokenBalanceService.getAccountBalances({
      accounts: ['0x62C236eDf6310a0298e54CCA8D6fa6a0cBF9B324'],
      networkType: 'evm',
    });
    expect(result[0].accountAddress).to.eq(testAccount);
  });
});
