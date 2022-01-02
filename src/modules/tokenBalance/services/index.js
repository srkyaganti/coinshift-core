const { define } = require('src/containerHelper');

module.exports = define(
  'tokenBalanceService',
  ({ getAccountBalancesMultiCall, networkTokenService }) => {
    const getAccountBalances = async (data) => {
      const { accounts, networkType } = data;
      const tokens = await networkTokenService.findAllByFilters({
        networkType,
      });
      return getAccountBalancesMultiCall.getAccountBalances(accounts, tokens);
    };

    return {
      getAccountBalances,
    };
  }
);
