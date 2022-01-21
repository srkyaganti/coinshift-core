const { define } = require('src/containerHelper');

module.exports = define(
  'userAccountOrganizationService',
  ({
    transactionDecorator: { transaction },
    userService,
    userOrganizationService,
    userAccountOrganizationRepository,
    accountService,
  }) => {
    const formUserAccountOrgMap = ({ userAccountOrgDetails }) => {
      const [userMap, userOrgMap, userAccountOrgMap, accountAddressMap] = [
        new Map(),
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
            accountAddressMap.set(`${userAccountOrg.account.accountAddress}`, {
              id: userAccountOrg.accountId,
            });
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
        accountAddressMap,
      };
    };

    const _formUserOrganizationArr = ({
      createdUsers,
      userOrgMap,
      organizationId,
      role,
    }) => {
      const userOrganizationArr = [];
      createdUsers.forEach((user) => {
        user = user.get({ plain: true });
        if (!userOrgMap.has(`${user.id}#${organizationId}`)) {
          userOrganizationArr.push({
            userId: user.id,
            organizationId,
            role,
            status: 'CREATED',
          });
        }
      });
      return userOrganizationArr;
    };

    const _formUserAccountOrganizationArr = ({
      createdUserOrganizations,
      userAccountOrgMap,
      createdAccount,
    }) => {
      const userAccountOrganizationArr = [];
      for (let createdUserOrganization of createdUserOrganizations) {
        createdUserOrganization = createdUserOrganization.get({
          plain: true,
        });
        if (
          !userAccountOrgMap.has(
            `${createdUserOrganization.id}#${createdAccount.id}`
          )
        ) {
          userAccountOrganizationArr.push({
            userOrganizationId: createdUserOrganization.id,
            accountId: createdAccount.id,
          });
        }
      }
      return userAccountOrganizationArr;
    };

    const _formUserArr = ({ owners, userMap }) => {
      const userArr = [];
      for (const owner of owners) {
        // New users
        if (!userMap.has(owner.walletAddress)) {
          userArr.push({
            walletAddress: owner.walletAddress,
            name: owner.name,
            user_additional_info: {
              isVerified: 0,
            },
          });
        }
      }
      return userArr;
    };

    const bulkCreateAccount = async (data) => {
      const {
        body: { orgAccounts, networkId },
      } = data;
      // create accounts
      for (const orgAccount of orgAccounts) {
        const { organizationId, role, accounts } = orgAccount;
        for (const account of accounts) {
          const { accountAddress, owners } = account;
          const walletAddresses = owners.map((owner) => owner.walletAddress);
          let createdAccount;
          const userAccountOrgDetails =
            await userService.findUserAccountOrgByWalletAddresses(
              walletAddresses
            );
          const { userMap, userOrgMap, userAccountOrgMap, accountAddressMap } =
            formUserAccountOrgMap({ userAccountOrgDetails });
          if (accountAddressMap.has(accountAddress)) {
            createdAccount = accountAddressMap.get(accountAddress);
          } else {
            createdAccount = await accountService.bulkCreateAccounts([
              {
                networkId,
                accountAddress,
              },
            ]);
            createdAccount = createdAccount[0].get({ plain: true });
          }
          // Get all fresh rows to insert
          const userArr = _formUserArr({ owners, userMap });
          await transaction(async () => {
            const createdUsers = await userService.bulkCreateUsers(userArr);
            // Get all fresh rows to insert
            const userOrganizationArr = _formUserOrganizationArr({
              createdUsers,
              userOrgMap,
              organizationId,
              role,
            });
            // Map users with organization
            const createdUserOrganizations =
              await userOrganizationService.bulkCreateUserOrganization(
                userOrganizationArr
              );
            // Get all fresh rows to insert
            const userAccountOrganizationArr = _formUserAccountOrganizationArr({
              createdUserOrganizations,
              userAccountOrgMap,
              createdAccount,
            });
            await userAccountOrganizationRepository.bulkCreate(
              userAccountOrganizationArr
            );
          })();
        }
      }
    };

    return {
      bulkCreateAccount,
    };
  }
);
