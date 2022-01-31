/* eslint-disable no-unused-vars */
const { define } = require('src/containerHelper');

module.exports = define(
  'userAccountOrganizationService',
  ({
    transactionDecorator: { transaction },
    userService,
    userOrganizationService,
    userAccountOrganizationRepository,
    accountService,
    userAccountOrgUtilService,
    constants: { ORGANIZATION_STATUS, USER_ROLES, RUNTIME_ERROR },
    CustomError,
    logger,
  }) => {
    const _formUserOrganizationArr = ({
      createdUsers,
      alreadyCreatedUsers,
      userOrgMap,
      organizationId,
    }) => {
      const [userOrganizationArr, alreadyUserOrganizationArr] = [[], []];
      // create new user organization
      createdUsers.forEach((user) => {
        user = user.get({ plain: true });
        if (!userOrgMap.has(`${user.id}#${organizationId}`)) {
          userOrganizationArr.push({
            userId: user.id,
            organizationId,
            role: USER_ROLES.SIGNER,
            status: ORGANIZATION_STATUS.INVITED,
          });
        }
      });
      // create user organization with those users who are not associated with any org
      alreadyCreatedUsers.forEach((user) => {
        if (!userOrgMap.has(`${user.userId}#${organizationId}`)) {
          userOrganizationArr.push({
            userId: user.userId,
            organizationId,
            role: USER_ROLES.SIGNER,
            status: ORGANIZATION_STATUS.INVITED,
          });
        }
      });
      // create new fresh list of user organizations which are not created
      for (const [identifier, _] of userOrgMap) {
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
      // create new user account organization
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
      // create new user account organization who are not associated with any org or accounts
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
      for (const [_, user] of userMap) {
        alreadyCreatedUserArr.push({
          userId: user.id,
        });
      }
      return { userArr, alreadyCreatedUserArr };
    };

    const findOrCreateAccount = async ({
      networkId,
      accountAddress,
      threshold,
      isImported,
    }) =>
      accountService.findOrCreateAccount({
        networkId,
        accountAddress,
        threshold,
        isImported,
      });

    const bulkCreateAccount = async (data) => {
      const {
        body: { orgAccounts },
      } = data;
      try {
        // create accounts
        for (const orgAccount of orgAccounts) {
          const { organizationId, accounts } = orgAccount;
          for (const account of accounts) {
            const { accountAddress, owners, threshold, networkId, isImported } =
              account;
            const walletAddresses = owners.map((owner) => owner.walletAddress);
            const createdAccount = await findOrCreateAccount({
              networkId,
              accountAddress,
              threshold,
              isImported,
            });
            const { userMap, userOrgMap, userAccountOrgMap } =
              await userAccountOrgUtilService.getUserOrgAccountInfoByMap({
                walletAddresses,
              });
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
                });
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

    const _transformer = (userAccDetails, walletAddress) => {
      const transformedResult = new Map();
      const formattedResponse = [];
      userAccDetails.forEach((userAccDetail) => {
        userAccDetail = userAccDetail.get({ plain: true });
        const isAccountPart =
          userAccDetail.user_organization.user.walletAddress === walletAddress;
        if (transformedResult.has(userAccDetail.accountId)) {
          const transformedResultObj = transformedResult.get(
            userAccDetail.accountId
          );
          if (transformedResultObj.owners.watchedSafe) {
            transformedResultObj.owners.watchedSafe = isAccountPart;
          }
          transformedResultObj.owners.push(
            userAccDetail.user_organization.user
          );
        } else {
          const userAccountObj = {
            ...userAccDetail.account,
            owners: [userAccDetail.user_organization.user],
            watchedSafe: isAccountPart,
          };
          transformedResult.set(userAccDetail.accountId, userAccountObj);
        }
      });
      for (const [accountId, userAccount] of transformedResult) {
        formattedResponse.push({
          accountId,
          ...userAccount,
        });
      }
      return formattedResponse;
    };

    const findUserOrgAccountsByUserIdOrgId = async (user, orgId) => {
      const { walletAddress } = user;
      // Get userOrgId from user_org table through orgId
      let userOrgDetails =
        await userOrganizationService.findUserOrganizationByOrgId(orgId);
      const userOrgIdArr = [];
      if (!userOrgDetails) {
        throw new CustomError(
          RUNTIME_ERROR.code,
          RUNTIME_ERROR.status,
          "Organization doesn't exists"
        );
      }
      userOrgDetails = userOrgDetails.get({ plain: true });
      // if (userOrgDetails.status === ORGANIZATION_STATUS.INVITED) {
      //   throw new CustomError(
      //     RUNTIME_ERROR.code,
      //     RUNTIME_ERROR.status,
      //     'Please accept the invitation first'
      //   );
      // }
      userOrgIdArr.push(userOrgDetails.id);
      // Get complete details from user account org through userOrgId
      const userAccDetails =
        await userAccountOrganizationRepository.findUserAccountOrgByUserIdOrgId(
          userOrgIdArr
        );
      return _transformer(userAccDetails, walletAddress);
    };

    return {
      bulkCreateAccount,
      findUserOrgAccountsByUserIdOrgId,
    };
  }
);
