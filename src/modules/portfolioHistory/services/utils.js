/* eslint-disable arrow-body-style */
const buildCreatePortfolioHistoryData = (organisationId, userId, configData, accountsData, organisationData, userData) => {
  return {
    tenant: 'COINSHIFT_CORE',
    subTenantId: organisationId,
    clientRefId: userId,
    tokens: {
      includes: configData.tokens?.includes ?? [],
    },
    startDate: configData.startDate,
    endDate: configData.endDate,
    interval: configData.interval,
    currencies: configData.currencies,
    accounts: configData.accounts.map(({ address, accountId, networkId }) => ({ address, networkId, accountRefId: accountId })),
    metadata: {
      version: 1,
      data: {
        accountsData,
        organisationData,
        userData,
      },
    },
  };
};

module.exports = {
  buildCreatePortfolioHistoryData,
};
