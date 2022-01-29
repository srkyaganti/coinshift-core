const { define } = require('src/containerHelper');

module.exports = define('userAccountOrgUtilService', ({ userService }) => {
  const _formUserAccountOrgMap = ({ userAccountOrgDetails }) => {
    const [userMap, userOrgMap, userAccountOrgMap] = [
      new Map(),
      new Map(),
      new Map(),
    ];
    for (let user of userAccountOrgDetails) {
      user = user.get({ plain: true });
      userMap.set(`${user.walletAddress}`, {
        id: user.id,
      });
      for (const userOrg of user.user_organizations) {
        userOrgMap.set(`${user.id}#${userOrg.organizationId}`, {
          id: userOrg.id,
        });
        for (const userAccountOrg of userOrg.user_account_organizations) {
          userAccountOrgMap.set(
            `${userAccountOrg.userOrganizationId}#${userAccountOrg.accountId}`,
            {
              id: userAccountOrg.id,
            }
          );
        }
      }
    }
    return {
      userMap,
      userOrgMap,
      userAccountOrgMap,
    };
  };

  const getUserOrgAccountInfoByMap = async ({ walletAddresses }) => {
    const userAccountOrgDetails =
      await userService.findUserAccountOrgByWalletAddresses(walletAddresses);
    return _formUserAccountOrgMap({ userAccountOrgDetails });
  };

  return {
    getUserOrgAccountInfoByMap,
  };
});
