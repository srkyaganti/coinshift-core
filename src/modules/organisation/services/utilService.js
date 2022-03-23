const { define } = require('src/containerHelper');

module.exports = define('userAccountOrgUtilService', ({ userService }) => {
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
    return {
      userMap,
      userOrgMap,
      userAccountOrgMap,
    };
  };

  const getUserOrgAccountInfoMapByWalletAddress = async ({ walletAddresses }) => {
    const userAccountOrgDetails = await userService.findUserAccountOrgByWalletAddresses(walletAddresses);
    return _formUserAccountOrgMap({ userAccountOrgDetails });
  };

  return {
    getUserOrgAccountInfoMapByWalletAddress,
  };
});
