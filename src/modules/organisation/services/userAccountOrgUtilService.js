const { define } = require('src/containerHelper');

module.exports = define('userAccountOrgUtilService', ({ web3, userService, accountService, userAccountOrganisationRepository }) => {
  const _formUserAccountOrgMap = ({ userAccountOrgDetails }) => {
    const [userMap, userOrgMap, userAccountOrgMap] = [new Map(), new Map(), new Map()];
    for (let user of userAccountOrgDetails) {
      user = user.get({ plain: true });
      const checksummedWalletAddress = web3.toCheckSum(user.walletAddress);
      userMap.set(`${checksummedWalletAddress}`, { id: user.id, walletAddress: checksummedWalletAddress });
      for (const userOrg of user.user_organisations) {
        userOrgMap.set(`${user.id}#${userOrg.organisationId}`, { id: userOrg.id });
        for (const userAccountOrg of userOrg.user_account_organisations) {
          userAccountOrgMap.set(`${userAccountOrg.userOrganisationId}#${userAccountOrg.accountId}`, { id: userAccountOrg.id });
        }
      }
    }
    return { userMap, userOrgMap, userAccountOrgMap };
  };

  const getUserOrgAccountInfoMapByWalletAddress = async ({ walletAddresses, organisationId }) => {
    const userAccountOrgDetails = await userService.findUserAccountOrgByWalletAddresses(walletAddresses, organisationId);
    return _formUserAccountOrgMap({ userAccountOrgDetails });
  };

  const getUserOrgAccountInfoMapByUserId = async ({ userIds }) => {
    const userAccountOrgDetails = await userService.findUserByUserIds(userIds);
    return _formUserAccountOrgMap({ userAccountOrgDetails });
  };

  const getUsersByOrgIdAccountId = async ({ accountId, organisationId }) => {
    const users = await userAccountOrganisationRepository.findUsersByAccountIdOrganisationId(accountId, organisationId);
    return users.map((user) => ({
      ...user?.user_organisation?.user?.get({ plain: true }),
      organisation: user?.user_organisation?.get({ plain: true }),
      account: user?.account?.get({ plain: true }),
    }));
  };

  const getSignersByOrgIdAccountId = async ({ accountId, organisationId }) => {
    const users = await userAccountOrganisationRepository.findSignersByAccountIdOrganisationId(accountId, organisationId);
    return users.map((user) => ({
      ...user?.user_organisation?.user.get({ plain: true }),
      organisation: user?.user_organisation?.get({ plain: true }),
      account: user?.account?.get({ plain: true }),
    }));
  };

  const getSignersByUserIdOrgId = async ({ userId, organisationId }) => {
    const users = await userAccountOrganisationRepository.findSignersByUserIdOrganisationId(userId, organisationId);
    return users.map((user) => ({
      ...user?.user_organisation?.user.get({ plain: true }),
      organisation: user?.user_organisation?.get({ plain: true }),
      account: user?.account?.get({ plain: true }),
    }));
  };

  const getSignersByUserIdAccountIdOrgId = async ({ userId, accountId, organisationId }) => {
    const users = await userAccountOrganisationRepository.findSignersByUserIdAccountIdOrganisationId(userId, accountId, organisationId);
    return users.map((user) => ({
      ...user?.user_organisation?.user.get({ plain: true }),
      organisation: user?.user_organisation?.get({ plain: true }),
      account: user?.account?.get({ plain: true }),
    }));
  };

  const getUserAccountOrgByUserIdAccountIdOrgId = (userId, accountId, organisationId) =>
    userAccountOrganisationRepository.findUsersByUserIdAccountIdOrganisationId(userId, accountId, organisationId);

  const getUserAccountOrgByOrgId = (organisationId) => userAccountOrganisationRepository.findAccountAddressesByOrganisationId(organisationId);

  const portfolioFilter = async ({ userOrgAccount, accountAddresses }) => {
    let filterAccountIds = [];
    let accountIds = [];
    if (accountAddresses) {
      const filterAccounts = await accountService.findAccountByAccountAddressesNetworkId(accountAddresses);
      filterAccountIds = filterAccounts.map((filterAccount) => filterAccount.id);
      accountIds = userOrgAccount.filter((account) => filterAccountIds.includes(account.accountId)).map((account) => account.accountId);
    } else {
      accountIds = userOrgAccount.map((account) => account.accountId);
    }
    return accountIds;
  };

  const getSignersByUserIdOrgIdNetworkId = async ({ userId, organisationId, networkId }) => {
    const users = await userAccountOrganisationRepository.findSignersByUserIdOrganisationIdNetworkId(userId, organisationId, networkId);
    return users.map((user) => ({
      ...user?.user_organisation?.user.get({ plain: true }),
      organisation: user?.user_organisation?.get({ plain: true }),
      account: user?.account?.get({ plain: true }),
    }));
  };

  return {
    getUserOrgAccountInfoMapByWalletAddress,
    getUserAccountOrgByOrgId,
    portfolioFilter,
    getUserOrgAccountInfoMapByUserId,
    getUsersByOrgIdAccountId,
    getUserAccountOrgByUserIdAccountIdOrgId,
    getSignersByOrgIdAccountId,
    getSignersByUserIdOrgId,
    getSignersByUserIdAccountIdOrgId,
    getSignersByUserIdOrgIdNetworkId,
  };
});
