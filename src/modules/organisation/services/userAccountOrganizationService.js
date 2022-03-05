const { define } = require('src/containerHelper');

module.exports = define(
  'userAccountOrganisationService',
  ({
    transactionDecorator: { transaction },
    userService,
    userOrganisationService,
    userAccountOrganisationRepository,
    accountService,
    userAccountOrgUtilService,
    constants: { ORGANIZATION_STATUS, USER_ROLES, events },
    logger,
    roleManagementService,
    accountTokenBalanceService,
    eventService,
    gnosisService,
    transactionActionService,
  }) => {
    const _formUserOrganizationArr = ({ createdUsers, alreadyCreatedUsers, userOrgMap, organisationId, moderatorRole }) => {
      const [userOrganisationArr, alreadyUserOrganizationArr] = [[], []];
      // create new user organisation
      createdUsers.forEach((user) => {
        user = user.get({ plain: true });
        if (!userOrgMap.has(`${user.id}#${organisationId}`)) {
          userOrganisationArr.push({ userId: user.id, organisationId, roleId: moderatorRole?.id, status: ORGANIZATION_STATUS.PENDING });
        }
      });
      // create user organisation with those users who are not associated with any org
      alreadyCreatedUsers.forEach((user) => {
        if (!userOrgMap.has(`${user.userId}#${organisationId}`)) {
          userOrganisationArr.push({ userId: user.userId, organisationId, roleId: moderatorRole?.id, status: ORGANIZATION_STATUS.PENDING });
        }
      });
      // create new fresh list of user organisations which are not created
      for (const identifier of Object.keys(userOrgMap)) {
        const userId = identifier.split('#')[0];
        alreadyUserOrganizationArr.push({ id: userOrgMap.get(`${userId}#${organisationId}`).id });
      }
      return { userOrganisationArr, alreadyUserOrganizationArr };
    };

    const _formUserAccountOrganizationArr = ({
      createdUserOrganizations,
      alreadyCreatedUserOrganizations,
      userAccountOrgMap,
      createdAccount,
      creatorUserOrg,
    }) => {
      const userAccountOrganisationArr = [];
      // create new user account organisation
      createdUserOrganizations.forEach((createdUserOrganization) => {
        createdUserOrganization = createdUserOrganization.get({ plain: true });
        if (!userAccountOrgMap.has(`${createdUserOrganization.id}#${createdAccount.id}`)) {
          let isSigner = true;
          if (creatorUserOrg.id === createdUserOrganization.id) {
            isSigner = false;
          }
          userAccountOrganisationArr.push({ userOrganisationId: createdUserOrganization.id, accountId: createdAccount.id, isSigner });
        }
      });
      // create new user account organisation who are not associated with any org or accounts
      alreadyCreatedUserOrganizations.forEach((alreadyCreatedUserOrganization) => {
        let isSigner = true;
        if (creatorUserOrg.id === alreadyCreatedUserOrganization.id) {
          isSigner = false;
        }
        if (!userAccountOrgMap.has(`${alreadyCreatedUserOrganization.id}#${createdAccount.id}`)) {
          userAccountOrganisationArr.push({ userOrganisationId: alreadyCreatedUserOrganization.id, accountId: createdAccount.id, isSigner });
        }
      });
      return userAccountOrganisationArr;
    };

    const _formUserArr = ({ owners, userMap, organisationId }) => {
      const contactArr = [];
      const [userArr, alreadyCreatedUserArr] = [[], []];
      owners.forEach((owner) => {
        // New users
        if (!userMap.has(owner.walletAddress)) {
          userArr.push({
            walletAddress: owner.walletAddress,
            name: owner.name,
            user_additional_info: { isVerified: 0 },
          });
          contactArr.push({ address: owner.walletAddress, organisationId });
        }
      });
      for (const user of Object.values(userMap)) {
        alreadyCreatedUserArr.push({ userId: user.id });
      }
      return { userArr, alreadyCreatedUserArr, contactArr };
    };

    const bulkCreateAccount = async (data) => {
      const {
        body: { orgAccounts },
        userId,
        walletAddress: creatorWalletAddress,
      } = data;
      try {
        const moderatorRole = await roleManagementService.getRoleByRoleName(USER_ROLES.MODERATOR);
        const [contactArr, callDataPromisesArr] = [[], {}];
        // create accounts
        for (const orgAccount of orgAccounts) {
          const { organisationId, accounts } = orgAccount;
          let creatorUserOrg = await userOrganisationService.findUserOrgByUserIdOrgId(userId, organisationId);
          contactArr.push({ organisationId, address: creatorWalletAddress });
          creatorUserOrg = creatorUserOrg.get({ plain: true });
          for (const account of accounts) {
            const { owners, threshold, networkId, source } = account;
            const walletAddresses = owners.map((owner) => owner.walletAddress);
            const callDataWalletAddress = Object.assign([], walletAddresses);
            walletAddresses.push(creatorWalletAddress);
            const createdAccount = await accountService.createAccountWithoutAddress({ networkId, threshold, source });
            const accountId = createdAccount.id;
            const { userMap, userOrgMap, userAccountOrgMap } = await userAccountOrgUtilService.getUserOrgAccountInfoByMap({ walletAddresses });
            // Get all fresh rows to insert
            const userObj = _formUserArr({ owners, userMap, organisationId });
            const { userArr, alreadyCreatedUserArr } = userObj;
            contactArr.push(...userObj.contactArr);
            await transaction(async () => {
              const createdUsers = await userService.bulkCreateUsers(userArr);
              // Get all fresh rows to insert
              const { userOrganisationArr, alreadyUserOrganizationArr } = _formUserOrganizationArr({
                createdUsers,
                alreadyCreatedUsers: alreadyCreatedUserArr,
                userOrgMap,
                organisationId,
                moderatorRole,
              });
              const createdUserOrganizations = await userOrganisationService.bulkCreateUserOrganization(userOrganisationArr);
              // Get all fresh rows to insert
              const userAccountOrganisationArr = _formUserAccountOrganizationArr({
                createdUserOrganizations,
                alreadyCreatedUserOrganizations: alreadyUserOrganizationArr,
                userAccountOrgMap,
                createdAccount,
                creatorUserOrg,
              });
              await userAccountOrganisationRepository.bulkCreate(userAccountOrganisationArr);
            })();
            const callDataPromise = gnosisService.createSafeCallData({
              threshold: `${threshold}`,
              networkId: `${networkId}`,
              ownerAddresses: callDataWalletAddress,
            });
            callDataPromisesArr[accountId] = callDataPromise;
          }
        }
        await eventService.publishAppEvent(events.ADD_CONTACT, contactArr);
        const callDataArr = await Promise.allSettled(
          Object.entries(callDataPromisesArr).map(async ([accountId, callData]) => [accountId, await callData])
        );
        const callDataMap = Object.fromEntries(callDataArr.filter((callData) => callData.status === 'fulfilled').map((callData) => callData.value));
        const transactionActionArr = [];
        for (const [accountId, callData] of Object.entries(callDataMap)) {
          transactionActionArr.push({ entityId: accountId, entityType: 'ACCOUNT', callData, status: 'CREATE' });
        }
        await transactionActionService.createBulkTransactionAction(transactionActionArr);
        return callDataMap;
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
        if (userAccDetail.user_organisation) {
          const isAccountPart = userAccDetail?.user_organisation?.user?.walletAddress === walletAddress;
          if (transformedResult.has(userAccDetail.accountId)) {
            const transformedResultObj = transformedResult.get(userAccDetail.accountId);
            if (transformedResultObj.owners.watchedSafe) {
              transformedResultObj.owners.watchedSafe = isAccountPart;
            }
            transformedResultObj.owners.push(userAccDetail.user_organisation.user);
          } else {
            const userAccountObj = { ...userAccDetail.account, owners: [userAccDetail.user_organisation.user], watchedSafe: isAccountPart };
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

    const getAccountDetails = async (user) => {
      const {
        walletAddress,
        organisation: { id: orgId },
      } = user;
      // Get userOrgId from user_org table through orgId
      const userOrgDetails = await userOrganisationService.findUserOrganizationByOrgId(orgId);
      const userOrgIdArr = [];
      userOrgDetails.forEach((userOrgDetail) => {
        userOrgIdArr.push(userOrgDetail.id);
      });
      // Get complete details from user account org through userOrgId
      const userAccDetails = await userAccountOrganisationRepository.findUserAccountOrgByUserIdOrgId(userOrgIdArr);
      return _transformer(userAccDetails, walletAddress);
    };

    const findOrgAccountByUserOrgIdAccountId = async (userOrganisationId, accountId) =>
      userAccountOrganisationRepository.findAccountByUserIdOrgId(userOrganisationId, accountId);

    const findAllUsersByAccountId = async (accountId) => {
      const userOrgAccountInstances = await userAccountOrganisationRepository.findUsersByAccountId(accountId);
      return userOrgAccountInstances.map((userOrgAccountInstance) => ({
        user: userOrgAccountInstance.user_organisation.user.get({ plain: true }),
        isSigner: userOrgAccountInstance.isSigner,
      }));
    };

    return { bulkCreateAccount, getAccountDetails, findOrgAccountByUserOrgIdAccountId, findAllUsersByAccountId };
  }
);
