const { services, logger } = require('../factory');

describe('Get balance of safe address', () => {
  it.only('Special Characters', async () => {
    const getAccountBalancesMultiCall = services('getAccountBalancesMultiCall');
    const networkTokenService = services('networkTokenService');
    const tokens = await networkTokenService.findAllByFilters({ networkType: 'evm', networkId: 10, isActive: true });
    const details = await getAccountBalancesMultiCall.getAccountBalances(['0xb3f2Cb8fA6A3b78e000fC482c39fcCb1682617E3'], tokens);
    console.log(details);
  });
});
