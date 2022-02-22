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
    constants: { ORGANIZATION_STATUS, USER_ROLES, events },
    logger,
    roleManagementService,
    accountTokenBalanceService,
    eventService,
  }) => {
    const _formUserOrganizationArr = ({ createdUsers, alreadyCreatedUsers, userOrgMap, organizationId, moderatorRole }) => {
      const [userOrganizationArr, alreadyUserOrganizationArr] = [[], []];
      // create new user organization
      createdUsers.forEach((user) => {
        user = user.get({ plain: true });
        if (!userOrgMap.has(`${user.id}#${organizationId}`)) {
          userOrganizationArr.push({
            userId: user.id,
            organizationId,
            roleId: moderatorRole?.id,
            status: ORGANIZATION_STATUS.PENDING,
          });
        }
      });
      // create user organization with those users who are not associated with any org
      alreadyCreatedUsers.forEach((user) => {
        if (!userOrgMap.has(`${user.userId}#${organizationId}`)) {
          userOrganizationArr.push({
            userId: user.userId,
            organizationId,
            roleId: moderatorRole?.id,
            status: ORGANIZATION_STATUS.PENDING,
          });
        }
      });
      // create new fresh list of user organizations which are not created
      for (const [identifier, _] of userOrgMap) {
        const userId = identifier.split('#')[0];
        alreadyUserOrganizationArr.push({ id: userOrgMap.get(`${userId}#${organizationId}`).id });
      }
      return { userOrganizationArr, alreadyUserOrganizationArr };
    };

    const _formUserAccountOrganizationArr = ({
      createdUserOrganizations,
      alreadyCreatedUserOrganizations,
      userAccountOrgMap,
      createdAccount,
      creatorUserOrg,
    }) => {
      const userAccountOrganizationArr = [];
      // create new user account organization
      createdUserOrganizations.forEach((createdUserOrganization) => {
        createdUserOrganization = createdUserOrganization.get({ plain: true });
        if (!userAccountOrgMap.has(`${createdUserOrganization.id}#${createdAccount.id}`)) {
          let isSigner = true;
          if (creatorUserOrg.id === createdUserOrganization.id) {
            isSigner = false;
          }
          userAccountOrganizationArr.push({ userOrganizationId: createdUserOrganization.id, accountId: createdAccount.id, isSigner });
        }
      });
      // create new user account organization who are not associated with any org or accounts
      alreadyCreatedUserOrganizations.forEach((alreadyCreatedUserOrganization) => {
        let isSigner = true;
        if (creatorUserOrg.id === alreadyCreatedUserOrganization.id) {
          isSigner = false;
        }
        if (!userAccountOrgMap.has(`${alreadyCreatedUserOrganization.id}#${createdAccount.id}`)) {
          userAccountOrganizationArr.push({ userOrganizationId: alreadyCreatedUserOrganization.id, accountId: createdAccount.id, isSigner });
        }
      });
      return userAccountOrganizationArr;
    };

    const _formUserArr = ({ owners, userMap, organizationId }) => {
      const contactArr = [];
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
          contactArr.push({
            address: owner.walletAddress,
            organizationId,
          });
        }
      });
      for (const [_, user] of userMap) {
        alreadyCreatedUserArr.push({ userId: user.id });
      }
      return { userArr, alreadyCreatedUserArr, contactArr };
    };

    const findOrCreateAccount = async ({ networkId, accountAddress, threshold, isImported }) =>
      accountService.findOrCreateAccount({ networkId, accountAddress, threshold, isImported });

    const bulkCreateAccount = async (data) => {
      const {
        body: { orgAccounts },
        userId,
        walletAddress: creatorWalletAddress,
      } = data;
      try {
        const moderatorRole = await roleManagementService.getRoleByRoleName(USER_ROLES.MODERATOR);
        const contactArr = [];
        // create accounts
        for (const orgAccount of orgAccounts) {
          const { organizationId, accounts } = orgAccount;
          let creatorUserOrg = await userOrganizationService.findUserOrgByUserIdOrgId(userId, organizationId);
          contactArr.push({ organizationId, address: creatorWalletAddress });
          creatorUserOrg = creatorUserOrg.get({ plain: true });
          for (const account of accounts) {
            const { accountAddress, owners, threshold, networkId, isImported } = account;
            const walletAddresses = owners.map((owner) => owner.walletAddress);
            walletAddresses.push(creatorWalletAddress);
            const createdAccount = await findOrCreateAccount({ networkId, accountAddress, threshold, isImported });
            const { userMap, userOrgMap, userAccountOrgMap } = await userAccountOrgUtilService.getUserOrgAccountInfoByMap({ walletAddresses });
            // Get all fresh rows to insert
            const userObj = _formUserArr({ owners, userMap, organizationId });
            const { userArr, alreadyCreatedUserArr } = userObj;
            contactArr.push(...userObj.contactArr);
            contactArr.push({
              address: accountAddress,
              organizationId,
            });
            await transaction(async () => {
              const createdUsers = await userService.bulkCreateUsers(userArr);
              // Get all fresh rows to insert
              const { userOrganizationArr, alreadyUserOrganizationArr } = _formUserOrganizationArr({
                createdUsers,
                alreadyCreatedUsers: alreadyCreatedUserArr,
                userOrgMap,
                organizationId,
                moderatorRole,
              });
              const createdUserOrganizations = await userOrganizationService.bulkCreateUserOrganization(userOrganizationArr);
              // Get all fresh rows to insert
              const userAccountOrganizationArr = _formUserAccountOrganizationArr({
                createdUserOrganizations,
                alreadyCreatedUserOrganizations: alreadyUserOrganizationArr,
                userAccountOrgMap,
                createdAccount,
                creatorUserOrg,
              });
              await userAccountOrganizationRepository.bulkCreate(userAccountOrganizationArr);
            })();
          }
        }
        await eventService.publishAppEvent(events.ADD_CONTACT, contactArr);
      } catch (error) {
        logger.error(`Error while creating accounts`, error);
        throw error;
      }
    };

    const _transformer = async (userAccDetails, walletAddress) => {
      const transformedResult = new Map();
      const [formattedResponse, accountIds] = [[], []];
      let accountTokenBalanceMap;
      userAccDetails.forEach((userAccDetail) => {
        userAccDetail = userAccDetail.get({ plain: true });
        if (userAccDetail.user_organization) {
          const isAccountPart = userAccDetail?.user_organization?.user?.walletAddress === walletAddress;
          if (transformedResult.has(userAccDetail.accountId)) {
            const transformedResultObj = transformedResult.get(userAccDetail.accountId);
            if (transformedResultObj.owners.watchedSafe) {
              transformedResultObj.owners.watchedSafe = isAccountPart;
            }
            transformedResultObj.owners.push(userAccDetail.user_organization.user);
          } else {
            const userAccountObj = { ...userAccDetail.account, owners: [userAccDetail.user_organization.user], watchedSafe: isAccountPart };
            transformedResult.set(userAccDetail.accountId, userAccountObj);
            accountIds.push(userAccDetail.accountId);
          }
        }
      });
      if (accountIds.length) {
        accountTokenBalanceMap = await accountTokenBalanceService.getAccountsTokenBalances(accountIds);
      }
      for (const [accountId, userAccount] of transformedResult) {
        const balances = accountTokenBalanceMap.get(accountId);
        formattedResponse.push({ accountId, ...userAccount, ...balances });
      }
      return formattedResponse;
    };

    const getAccountDetails = async (user, orgId) => {
      const { walletAddress } = user;
      // Get userOrgId from user_org table through orgId
      const userOrgDetails = await userOrganizationService.findUserOrganizationByOrgId(orgId);
      const userOrgIdArr = [];
      userOrgDetails.forEach((userOrgDetail) => {
        userOrgIdArr.push(userOrgDetail.id);
      });
      // Get complete details from user account org through userOrgId
      const userAccDetails = await userAccountOrganizationRepository.findUserAccountOrgByUserIdOrgId(userOrgIdArr);
      return _transformer(userAccDetails, walletAddress);
    };

    const findOrgAccountByUserOrgIdAccountId = async (userOrganizationId, accountId) =>
      userAccountOrganizationRepository.findAccountByUserIdOrgId(userOrganizationId, accountId);

    const findAllUsersByAccountId = async (accountId) => {
      const userOrgAccountInstances = await userAccountOrganizationRepository.findUsersByAccountId(accountId);
      return userOrgAccountInstances.map((userOrgAccountInstance) => ({
        user: userOrgAccountInstance.user_organization.user.get({ plain: true }),
        isSigner: userOrgAccountInstance.isSigner,
      }));
    };

    return {
      bulkCreateAccount,
      getAccountDetails,
      findOrgAccountByUserOrgIdAccountId,
      findAllUsersByAccountId,
    };
  }
);
