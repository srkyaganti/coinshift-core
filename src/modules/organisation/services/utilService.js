const { define } = require('src/containerHelper');

module.exports = define('userAccountOrgUtilService', ({ userService, userAccountOrganisationRepository }) => {
  const _formUserAccountOrgMap = ({ userAccountOrgDetails }) => {
    const [userMap, userOrgMap, userAccountOrgMap] = [new Map(), new Map(), new Map()];
    for (let user of userAccountOrgDetails) {
      user = user.get({ plain: true });
      userMap.set(`${user.walletAddress}`, { id: user.id });
      for (const userOrg of user.user_organisations) {
        userOrgMap.set(`${user.id}#${userOrg.organisationId}`, { id: userOrg.id });
        for (const userAccountOrg of userOrg.user_account_organisations) {
          userAccountOrgMap.set(`${userAccountOrg.userOrganisationId}#${userAccountOrg.accountId}`, { id: userAccountOrg.id });
        }
      }
    }
    return { userMap, userOrgMap, userAccountOrgMap };
  };

  const getUserOrgAccountInfoMapByWalletAddress = async ({ walletAddresses }) => {
    const userAccountOrgDetails = await userService.findUserAccountOrgByWalletAddresses(walletAddresses);
    return _formUserAccountOrgMap({ userAccountOrgDetails });
  };

  const getUserOrgAccountInfoMapByUserId = async ({ userIds }) => {
    const userAccountOrgDetails = await userService.findUserByUserIds(userIds);
    return _formUserAccountOrgMap({ userAccountOrgDetails });
  };

  const getUsersByOrgIdAccountId = async ({ accountId, organisationId }) => {
    const users = await userAccountOrganisationRepository.findUsersByAccountIdOrganisationId(accountId, organisationId);
    return users.map((user) => ({
      ...user?.user_organisation?.user.get({ plain: true }),
      organisation: user?.user_organisation?.get({ plain: true }),
      account: user?.account?.get({ plain: true }),
    }));
  };

  const getUserAccountOrgByUserIdAccountIdOrgId = (userId, accountId, organisationId) =>
    userAccountOrganisationRepository.findUsersByUserIdAccountIdOrganisationId(userId, accountId, organisationId);

  return {
    getUserOrgAccountInfoMapByWalletAddress,
    getUserOrgAccountInfoMapByUserId,
    getUsersByOrgIdAccountId,
    getUserAccountOrgByUserIdAccountIdOrgId,
  };
});
