const { expect } = require('chai');
const { services, repositories } = require('../factory');

describe('Account Balance', () => {
  it('Get Account balance', async () => {
    const accountRepository = repositories('accountRepository');
    const account = await accountRepository.findBy(['accountAddress'], { networkId: 4 });
    console.log(account);
    const testAccount = account?.accountAddress;
    const tokenBalanceService = services('tokenBalanceService');
    const result = await tokenBalanceService.getAccountBalances({
      accounts: [testAccount],
      networkType: 'evm',
    });
    expect(result[0].accountAddress).to.eq(testAccount);
  });
});
