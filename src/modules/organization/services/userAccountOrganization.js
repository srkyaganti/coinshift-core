const { define } = require('src/containerHelper');
const { loggers } = require('winston');

module.exports = define(
  'userAccountOrganizationService',
  ({
    transactionDecorator: { transaction },
    userService,
    userOrganizationService,
    userAccountOrganizationRepository,
    accountService,
    logger,
  }) => {
    const formUserAccountOrgMap = ({ userAccountOrgDetails }) => {
      const [userMap, userOrgMap, userAccountOrgMap] = [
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

    const _formUserOrganizationArr = ({
      createdUsers,
      alreadyCreatedUsers,
      userOrgMap,
      organizationId,
      role,
    }) => {
      const [userOrganizationArr, alreadyUserOrganizationArr] = [[], []];
      // create new user organization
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
      // create user organization with those users who are not associated with any org
      alreadyCreatedUsers.forEach((user) => {
        if (!userOrgMap.has(`${user.userId}#${organizationId}`)) {
          userOrganizationArr.push({
            userId: user.userId,
            organizationId,
            role,
            status: 'CREATED',
          });
        }
      });
      // create new fresh list of user organizations which are not created
      for (const [identifier, userOrg] of userOrgMap) {
        const userId = identifier.split('#')[0];
        alreadyUserOrganizationArr.push({
          id: userOrgMap.get(`${userId}#${organizationId}`).id,
        });
      }
      return { userOrganizationArr, alreadyUserOrganizationArr };
    };

    const _formUserAccountOrganizationArr = ({
      createdUserOrganizations,
      alreadyCreatedUserOrganizations,
      userAccountOrgMap,
      createdAccount,
    }) => {
      const userAccountOrganizationArr = [];
      createdUserOrganizations.forEach((createdUserOrganization) => {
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
      });
      alreadyCreatedUserOrganizations.forEach(
        (alreadyCreatedUserOrganization) => {
          if (
            !userAccountOrgMap.has(
              `${alreadyCreatedUserOrganization.id}#${createdAccount.id}`
            )
          ) {
            userAccountOrganizationArr.push({
              userOrganizationId: alreadyCreatedUserOrganization.id,
              accountId: createdAccount.id,
            });
          }
        }
      );
      return userAccountOrganizationArr;
    };

    const _formUserArr = ({ owners, userMap }) => {
      const [userArr, alreadyCreatedUserArr] = [[], []];
      owners.forEach((owner) => {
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
      });
      for (const [walletAddress, user] of userMap) {
        alreadyCreatedUserArr.push({
          userId: user.id,
        });
      }
      return { userArr, alreadyCreatedUserArr };
    };

    const findOrCreateAccount = async ({ networkId, accountAddress }) =>
      accountService.findOrCreateAccount({
        networkId,
        accountAddress,
      });

    const bulkCreateAccount = async (data) => {
      const {
        body: { orgAccounts, networkId },
      } = data;
      try {
        // create accounts
        for (const orgAccount of orgAccounts) {
          const { organizationId, role, accounts } = orgAccount;
          for (const account of accounts) {
            const { accountAddress, owners } = account;
            const walletAddresses = owners.map((owner) => owner.walletAddress);
            const createdAccount = await findOrCreateAccount({
              networkId,
              accountAddress,
            });
            const userAccountOrgDetails =
              await userService.findUserAccountOrgByWalletAddresses(
                walletAddresses
              );
            const { userMap, userOrgMap, userAccountOrgMap } =
              formUserAccountOrgMap({ userAccountOrgDetails });
            // Get all fresh rows to insert
            const { userArr, alreadyCreatedUserArr } = _formUserArr({
              owners,
              userMap,
            });
            await transaction(async () => {
              const createdUsers = await userService.bulkCreateUsers(userArr);
              // Get all fresh rows to insert
              const { userOrganizationArr, alreadyUserOrganizationArr } =
                _formUserOrganizationArr({
                  createdUsers,
                  alreadyCreatedUsers: alreadyCreatedUserArr,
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
              const userAccountOrganizationArr =
                _formUserAccountOrganizationArr({
                  createdUserOrganizations,
                  alreadyCreatedUserOrganizations: alreadyUserOrganizationArr,
                  userAccountOrgMap,
                  createdAccount,
                });
              await userAccountOrganizationRepository.bulkCreate(
                userAccountOrganizationArr
              );
            })();
          }
        }
      } catch (error) {
        logger.error(`Error while creating accounts`, error);
        throw error;
      }
    };

    return {
      bulkCreateAccount,
    };
  }
);
