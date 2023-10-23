const { omit, difference, groupBy } = require('ramda');
const { define } = require('src/containerHelper');
const _ = require('lodash');

module.exports = define(
  'userAccountOrganisationService',
  ({
    transactionNotificationService,
    transactionDecorator: { transaction },
    gnosisApiService,
    web3,
    networkTokenService,
    getAccountBalancesMultiCall,
    transactionHistoryService,
    userService,
    userOrganisationService,
    userAccountOrganisationRepository,
    userOrganisationRepository,
    accountService,
    userAccountOrgUtilService,
    organisationAccountRepository,
    CustomError,
    indexerService,
    constants: {
      ACCOUNT,
      ORGANISATION_STATUS,
      NOTIFICATION_LIST,
      USER_ROLES,
      TRANSACTION,
      events,
      cacheKeys,
      CACHE_EXPIRY,
      RUNTIME_ERROR,
      notifications,
      V1_MIGRATION,
      URLS,
      FAILED_TO_GET_LIVE_PORTFOLIO_ERROR,
    },
    logger,
    cache,
    roleManagementService,
    eventService,
    httpClient,
    gnosisService,
    transactionService,
    tokenPricesService,
    bigNumber,
    transactionUtilService,
    config,
    nativeTokenUtilService,
    organizationNetworkTokenService,
    organisationAccountService,
    cls,
    superTokenService,
    streamPayoutService,
    v1MigrationUtilService,
    v1ApiService,
  }) => {
    const updateAccountBalanceCacheEventHandler = async ({ data }) => {
      const { accountAddress, networkId, tokenPrice, organisationId } = data;
      const networkType = 'evm';
      // eslint-disable-next-line no-use-before-define
      const tokens = await getAllTokenWithOrgTokens({ organisationId, networkType, networkId });
      let allTokenInfo = await getAccountBalancesMultiCall.getAccountBalances([accountAddress], tokens);
      allTokenInfo = Object.fromEntries(Object.entries(allTokenInfo).map(([key, value]) => [web3.toCheckSum(key), value]));

      const tokensInfo = allTokenInfo?.[accountAddress]?.[networkId] ?? {};
      const [networkBalancesPromises, tokenPricePromises] = [[], []];
      for (const [tokenAddress, balance] of Object.entries(tokensInfo)) {
        if (balance > 0) {
          logger.info(`Get balances and tokenInfo for account ${accountAddress} having networkId ${networkId} and tokenAddress ${tokenAddress}`);
          networkBalancesPromises.push(networkTokenService.setOrGetCacheByNetworkIdTokenAddress(networkId, tokenAddress));
          Object.keys(tokenPrice) &&
            tokenPricePromises.push(
              tokenPricesService.bulkPromisesByNetworkIdTokenAddress({
                networkId,
                tokenAddress,
              })
            );
        }
      }
      // Temp implementation to get native token balance
      const rpcWeb3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const balance = bigNumber.wrap(rpcWeb3Instance.utils.fromWei(await rpcWeb3Instance.eth.getBalance(accountAddress))).toNumber();
      const nativeTokenInfo = nativeTokenUtilService.getNativeTokenInfo(networkId);
      const { nativeTokenPriceTokenAddress } = nativeTokenInfo;
      const nativeTokenPrice = await tokenPricesService.getPricesByNetworkIdTokenAddress({
        networkId: nativeTokenInfo.networkId,
        tokenAddress: nativeTokenInfo.address,
      });

      const nativeBalance = {
        tokenInfo: nativeTokenInfo,
        balance,
        fiatConversion: nativeTokenPrice,
        fiatBalance: bigNumber.multiply(balance, nativeTokenPrice).decimalPlaces(5).toNumber(),
      };
      // bulk promises token prices
      if (tokenPricePromises.length) {
        const resolvedPricesPromises = await Promise.allSettled(tokenPricePromises);
        resolvedPricesPromises
          .filter((tokenPriceObj) => tokenPriceObj.status === 'fulfilled')
          .forEach((tokenPriceObj) => {
            tokenPriceObj = tokenPriceObj.value;
            if (!tokenPrice[tokenPriceObj.networkId]) {
              tokenPrice[tokenPriceObj.networkId] = { [tokenPriceObj.tokenAddress]: tokenPriceObj.currentPrice };
            } else {
              tokenPrice[tokenPriceObj.networkId][tokenPriceObj.tokenAddress] = tokenPriceObj.currentPrice;
            }
          });
      }
      const superTokensBalances = await superTokenService.getBalances({ networkId, accountAddress });
      // bulk promises network token amount
      const resolvedPromises = await Promise.allSettled(networkBalancesPromises);
      const accountBalanceInfo = resolvedPromises
        .filter((networkBalances) => networkBalances.status === 'fulfilled' && networkBalances.value.address !== nativeTokenPriceTokenAddress)
        .map((networkBalances) => {
          const tokenObj = {};
          const sanitizedBalance = omit(['networkType', 'source'], networkBalances.value);
          tokenObj.tokenInfo = sanitizedBalance;
          tokenObj.balance = tokensInfo[web3.toCheckSum(sanitizedBalance.address)];
          tokenObj.fiatConversion = tokenPrice?.[sanitizedBalance.networkId]?.[sanitizedBalance.address] ?? 0;
          tokenObj.fiatBalance = bigNumber.multiply(tokenObj.balance, tokenObj.fiatConversion).decimalPlaces(5).toNumber();
          return tokenObj;
        });
      if (superTokensBalances.size > 0) {
        for (const accountBalance of accountBalanceInfo) {
          const accountBalanceClone = JSON.parse(JSON.stringify(accountBalance));
          if (superTokensBalances.has(accountBalanceClone.tokenInfo.address)) {
            const superTokenInfo = superTokensBalances.get(accountBalanceClone.tokenInfo.address);
            accountBalanceClone.tokenInfo.address = superTokenInfo.superTokenAddress;
            accountBalanceClone.tokenInfo.symbol = superTokenInfo.symbol;
            accountBalanceClone.tokenInfo.name = superTokenInfo.name;
            accountBalanceClone.balance = superTokenInfo.balance;
            accountBalanceClone.fiatBalance = bigNumber.multiply(superTokenInfo.balance, accountBalanceClone.fiatConversion).toNumber();
            accountBalanceClone.tokenType = 'SUPER_TOKEN';
            accountBalanceClone.underlyingToken = superTokenInfo.underlyingToken;
            accountBalanceInfo.push({ ...accountBalanceClone });
          }
        }
      }
      if (nativeBalance.balance > 0) {
        accountBalanceInfo.push(nativeBalance);
      }
      if (accountBalanceInfo.length) {
        await cache.set(
          cacheKeys.safeBalance(accountAddress, networkId),
          JSON.stringify({ networkId, balance: accountBalanceInfo }),
          CACHE_EXPIRY.SAFE_BALANCE
        );
        return { networkId, balance: accountBalanceInfo };
      }
      return {};
    };

    const _formUserOrganisationArr = ({ createdUsers, alreadyCreatedUsers, userOrgMap, organisationId, memberRole }) => {
      const [userOrganisationArr, alreadyUserOrganisationArr] = [[], []];
      // create new user organisation
      createdUsers.forEach((user) => {
        user = user.get({ plain: true });
        if (!userOrgMap.has(`${user.id}#${organisationId}`)) {
          userOrganisationArr.push({
            userId: user.id,
            organisationId,
            roleId: memberRole?.id,
            status: ORGANISATION_STATUS.PENDING,
          });
        }
      });
      const userOrgArrMap = userOrganisationArr.map((userOrg) => `${userOrg.userId}#${userOrg.organisationId}`);
      // create user organisation with those users who are not associated with any org
      alreadyCreatedUsers.forEach((user) => {
        if (!userOrgMap.has(`${user.userId}#${organisationId}`) && !userOrgArrMap.includes(`${user.userId}#${organisationId}`)) {
          userOrganisationArr.push({
            userId: user.userId,
            organisationId,
            roleId: memberRole?.id,
            status: ORGANISATION_STATUS.PENDING,
          });
        }
      });
      // create new fresh list of user organisations which are not created
      for (const identifier of userOrgMap.keys()) {
        const userId = identifier.split('#')[0];
        if (userOrgMap.get(`${userId}#${organisationId}`)?.id) {
          alreadyUserOrganisationArr.push({ id: userOrgMap.get(`${userId}#${organisationId}`).id });
        }
      }
      return { userOrganisationArr, alreadyUserOrganisationArr };
    };

    const _formUserAccountOrganisationArr = ({ createdUserOrganisations, alreadyCreatedUserOrganisations, userAccountOrgMap, createdAccount }) => {
      const userAccountOrganisationArr = [];
      // create new user account organisation
      createdUserOrganisations.forEach((createdUserOrganisation) => {
        createdUserOrganisation = createdUserOrganisation.get({ plain: true });
        if (!userAccountOrgMap.has(`${createdUserOrganisation.id}#${createdAccount.id}`)) {
          userAccountOrganisationArr.push({
            accountName: createdAccount.name || createdAccount.accountName,
            userOrganisationId: createdUserOrganisation.id,
            accountId: createdAccount.id,
            isActive: true,
          });
        }
      });

      const userAccountOrgArrMap = userAccountOrganisationArr.map(
        (userAccountOrg) => `${userAccountOrg.userOrganisationId}#${userAccountOrg.accountId}`
      );
      // create new user account organisation who are not associated with any org or accounts
      alreadyCreatedUserOrganisations.forEach((alreadyCreatedUserOrganisation) => {
        if (
          !userAccountOrgMap.has(`${alreadyCreatedUserOrganisation.id}#${createdAccount.id}`) &&
          !userAccountOrgArrMap.includes(`${alreadyCreatedUserOrganisation.id}#${createdAccount.id}`)
        ) {
          userAccountOrganisationArr.push({
            accountName: createdAccount.name || createdAccount.accountName,
            userOrganisationId: alreadyCreatedUserOrganisation.id,
            accountId: createdAccount.id,
            isActive: true,
          });
        }
      });
      return userAccountOrganisationArr;
    };

    const _formUserArr = ({ owners, invites, userMap, organisationId }) => {
      const [userArr, alreadyCreatedUserArr, contactArr] = [[], [], []];
      // const ownersList = owners.map((owner) => owner.walletAddress);
      owners.forEach((owner) => {
        // New users
        const walletAddress = web3.toCheckSum(owner.walletAddress);
        if (!userMap.has(walletAddress)) {
          userArr.push({
            walletAddress,
            name: owner.name,
            user_additional_info: { isVerified: 0 },
          });
        }
        contactArr.push({ address: walletAddress, organisationId });
      });

      const usersList = userArr.map((user) => user.walletAddress);

      invites.forEach((invite) => {
        const walletAddress = web3.toCheckSum(invite.address);
        // if (!userMap.has(walletAddress)) {
        // if (!userMap.has(walletAddress) && !ownersList.includes(walletAddress)) {
        if (!userMap.has(walletAddress) && !usersList.includes(walletAddress)) {
          userArr.push({
            walletAddress,
            name: null,
            user_additional_info: { isVerified: 0 },
          });
        }
        contactArr.push({ address: walletAddress, organisationId });
      });

      for (const user of userMap.values()) {
        alreadyCreatedUserArr.push({ id: user.id, userId: user.id, walletAddress: user.walletAddress });
      }
      return { userArr, alreadyCreatedUserArr, contactArr };
    };

    const findAccountByAccountAddress = async ({ isImported, source, accountAddress, networkId }) => {
      if (accountAddress) {
        return accountService.findOrCreateAccount({ networkId, accountAddress, source, isImported });
      }
      return accountService.createAccountWithoutAddress({ networkId, source, isImported });
    };

    const bulkCreateAccount = async (data) => {
      const {
        body: { accounts, invites = [] },
        userId,
        organisationId,
        internalCall,
      } = data;
      let { walletAddress: creatorWalletAddress } = data;
      try {
        const memberRole = await roleManagementService.getRoleByRoleName(USER_ROLES.MEMBER);
        const [contactArr, orgAccountArr] = [[], []];
        creatorWalletAddress = web3.toCheckSum(creatorWalletAddress);
        // create accounts
        const creatorUserOrg = await userOrganisationService.findUserOrgByUserIdOrgId(userId, organisationId);
        contactArr.push({ organisationId, address: creatorWalletAddress });
        if (!creatorUserOrg) {
          // edge case
          return null;
        }

        // push indexing requests
        const accountsForIndexing = accounts.map(({ accountAddress, networkId }) => ({
          address: accountAddress,
          networkId,
        }));
        await indexerService.submitAccountsForIndexing(accountsForIndexing);

        const accountIds = [];
        for (const account of accounts) {
          const { owners, isImported, networkId, source, accountAddress, accountName } = account;
          const callDataWalletAddresses = owners.map((owner) => web3.toCheckSum(owner.walletAddress));
          const newInvitees = invites.map((invite) => web3.toCheckSum(invite.address));
          // walletAddresses.push(creatorWalletAddress);
          const createdAccount = await findAccountByAccountAddress({ isImported, source, accountAddress, networkId });
          const accountId = createdAccount.id;
          orgAccountArr.push({ accountName, accountId, organisationId, isActive: true });
          accountIds.push(accountId);
          const { userMap, userOrgMap, userAccountOrgMap } = await userAccountOrgUtilService.getUserOrgAccountInfoMapByWalletAddress({
            walletAddresses: [...callDataWalletAddresses, ...newInvitees],
            organisationId,
          });

          // Get all fresh rows to insert
          const userObj = _formUserArr({ owners, invites, userMap, organisationId });

          const { userArr, alreadyCreatedUserArr } = userObj;
          contactArr.push(...userObj.contactArr);

          await transaction(async () => {
            // owners flow
            const createdUsers = await userService.bulkCreateUsers(userArr);

            // update invites users status to "INVITED"
            const userIdsToInvite = [];
            [...createdUsers, ...alreadyCreatedUserArr].forEach((user) => {
              if ((newInvitees || []).includes(user.walletAddress)) {
                userIdsToInvite.push(user.id);
              }
            });

            // Get all fresh rows to insert
            const { userOrganisationArr, alreadyUserOrganisationArr } = _formUserOrganisationArr({
              createdUsers,
              alreadyCreatedUsers: alreadyCreatedUserArr,
              userOrgMap,
              organisationId,
              memberRole,
            });

            const createdUserOrganisations = await userOrganisationService.bulkCreateUserOrganisation(userOrganisationArr);
            await userOrganisationService.bulkUpdateUserOrganisation(userOrganisationArr, ['status', 'is_active']);
            // Get all fresh rows to insert
            const userAccountOrganisationArr = _formUserAccountOrganisationArr({
              createdUserOrganisations,
              alreadyCreatedUserOrganisations: alreadyUserOrganisationArr,
              userAccountOrgMap,
              createdAccount,
            });
            await userAccountOrganisationRepository.bulkCreate(userAccountOrganisationArr);
            await userAccountOrganisationRepository.bulkUpdate(userAccountOrganisationArr, ['isActive', 'accountName']);

            // creator flow
            const userOrg = await userOrganisationService.findOrCreateUserOrganisation({
              userId,
              organisationId,
              role: memberRole,
              status: ORGANISATION_STATUS.CREATED,
            });
            await userAccountOrganisationRepository.bulkCreate([
              {
                accountName,
                userOrganisationId: userOrg.id,
                accountId: createdAccount.id,
                isActive: true,
              },
            ]);
            await userOrganisationService.sendInvitation({ organisationId, userIds: userIdsToInvite });
          })();

          logger.info(`bulkOperationOrganisationAccount ::   ${JSON.stringify(orgAccountArr)} ${organisationId}`);
          if (!!accountAddress) {
            await organisationAccountService.bulkOperationOrganisationAccount(orgAccountArr, organisationId);

            if (!internalCall) {
              await transactionHistoryService.pullTransactionHistoryBySafeAddress({
                accountAddress,
                networkId,
              });
              // import safe notification
              await transactionNotificationService.sendSafeNotification({
                userId,
                account: createdAccount,
                organisationId,
                networkId,
                notificationType: notifications.NOTIFICATION_TYPES.PUSH,
              });
            }
          }
        }

        // add contact
        await eventService.publishAppEvent(events.ADD_CONTACT, contactArr);

        !internalCall &&
          (await transactionNotificationService.sendAllSafeImportedNotification({
            userId,
            accountIds,
            organisationId,
            notificationType: notifications.NOTIFICATION_TYPES.PUSH,
          }));

        const accountList = [];
        for (const account of accounts) {
          accountList.push({
            accountAddress: account.accountAddress,
            ownersCount: account.owners ? account.owners.length : 0,
            exploreUrl: `${config.networks[account.networkId].accountExploreUrl}/${account.accountAddress}`,
          });
        }
        !internalCall &&
          (await transactionNotificationService.sendAllSafeImportedNotification({
            payload: { source: TRANSACTION.ORIGIN.SOURCE, accounts: accountList },
            user: { id: userId },
            account: {},
            organisation: { id: organisationId },
            transaction: {},
            notificationType: notifications.NOTIFICATION_TYPES.SLACK,
          }));

        return 'Bulk Accounts created successfully';
      } catch (error) {
        logger.error(`Error while creating accounts`, error);
        throw error;
      }
    };

    const _transformer = async ({
      userAccDetails,
      walletAddress,
      accountAddressesNetworkIds,
      orgAccountsMap,
      loggedInUserId,
      organisationId,
      migrationAccountOrgMap,
      userSignatureMap,
      v1Safes,
    }) => {
      const [formattedResponse, accountIds, transformedResult, walletAccountMap] = [[], [], new Map(), new Map()];
      userAccDetails = userAccDetails.map((e) => e.get({ plain: true }));

      // get owners of all accounts in the org
      const safeOwnersResult = await gnosisService.getSafeOwners({
        requests: Object.values(orgAccountsMap).map(({ account: { networkId, accountAddress: safeAddress } }) => ({
          safeAddress,
          networkId,
        })),
      });

      logger.info('test');
      logger.info('test');
      logger.info('test');

      for (let i = 0; i < userAccDetails.length; i++) {
        const userAccDetail = userAccDetails[i];
        const {
          account: { networkId, accountAddress },
        } = userAccDetail;
        const { owners } = safeOwnersResult[accountAddress][networkId];
        const isSigner = owners.includes(walletAddress);
        if (walletAccountMap.has(userAccDetail.accountId) && isSigner) {
          const elements = walletAccountMap.get(userAccDetail.accountId);
          elements.add(userAccDetail.user_organisation.user.walletAddress);
          walletAccountMap.set(userAccDetail.accountId, elements);
        } else if (isSigner) {
          walletAccountMap.set(userAccDetail.accountId, new Set([userAccDetail.user_organisation.user.walletAddress]));
        }
      }
      // const walletAddresses = userAccDetails.map((userAccDetail) => userAccDetail?.user_organisation?.user?.walletAddress);
      for (const userAccDetail of userAccDetails) {
        userAccDetail.account.accountName = orgAccountsMap[userAccDetail.accountId]?.accountName ?? ACCOUNT.NAME;
        if (
          accountAddressesNetworkIds &&
          !accountAddressesNetworkIds.includes(`${userAccDetail.account.networkId}_${userAccDetail.account.accountAddress}`)
        ) {
          continue;
        }
        if (userAccDetail.user_organisation) {
          const shouldHideUserInfo = userAccDetail.user_organisation.status !== ORGANISATION_STATUS.CREATED;
          if (transformedResult.has(userAccDetail.accountId)) {
            const transformedResultObj = transformedResult.get(userAccDetail.accountId);
            const {
              account: { networkId, accountAddress },
            } = userAccDetail;
            const { owners } = safeOwnersResult[accountAddress][networkId];
            if (!owners.includes(userAccDetail.user_organisation.user.walletAddress)) {
              continue;
            }
            const migration = migrationAccountOrgMap.get(`${userAccDetail.accountId}#${organisationId}`);
            userAccDetail.isV1Safe = v1Safes.includes(accountAddress);
            userAccDetail.migrationStatus = migration?.migrationStatus ?? V1_MIGRATION.STATUS.NOT_STARTED;
            userAccDetail.user_organisation.user.hasSignature = !!userSignatureMap.get(userAccDetail.user_organisation.user.id)?.signature;
            // Hide user info if the user hasn't joined the organisation yet.
            const userInfo = userAccDetail.user_organisation.user;
            if (shouldHideUserInfo) {
              delete userInfo.name;
              delete userInfo.email;
            }
            transformedResultObj.owners.push({
              ...userInfo,
              role: userAccDetail.user_organisation.role_master.role,
            });
          } else {
            const {
              account: { networkId, accountAddress },
            } = userAccDetail;
            const { owners, threshold } = safeOwnersResult[accountAddress][networkId];
            if (!owners.includes(userAccDetail.user_organisation.user.walletAddress)) {
              continue;
            }
            const migration = migrationAccountOrgMap.get(`${userAccDetail.accountId}#${organisationId}`);
            const userAccountObj = {
              ...userAccDetail.account,
              owners: [],
              watchedSafe: !walletAccountMap.get(userAccDetail.accountId)?.has(walletAddress),
              threshold,
            };
            userAccountObj.isV1Safe = v1Safes.includes(accountAddress);
            userAccountObj.migrationStatus = migration?.migrationStatus ?? V1_MIGRATION.STATUS.NOT_STARTED;
            userAccDetail.user_organisation.user.hasSignature = !!userSignatureMap.get(userAccDetail.user_organisation.user.id)?.signature;
            const userInfo = userAccDetail.user_organisation.user;
            // Hide user info if the user hasn't joined the organisation yet.
            if (shouldHideUserInfo) {
              delete userInfo.name;
              delete userInfo.email;
            }
            userAccountObj.owners.push({
              ...userInfo,
              role: userAccDetail.user_organisation.role_master.role,
            });
            transformedResult.set(userAccDetail.accountId, userAccountObj);
            accountIds.push(userAccDetail.accountId);
          }
        }
      }
      for (const [accountId, userAccount] of transformedResult) {
        const { owners } = safeOwnersResult[userAccount.accountAddress][userAccount.networkId];
        const coinshiftOwners = userAccount?.owners.map((owner) => owner.walletAddress);
        const leftOutOwnersWalletAddresses = difference(owners, coinshiftOwners);
        const removeOutOwnersWalletAddresses = difference(coinshiftOwners, owners);
        leftOutOwnersWalletAddresses.forEach((leftOutOwnersWalletAddress) => {
          const ownerData = { walletAddress: leftOutOwnersWalletAddress, role: USER_ROLES.MEMBER };
          if (!userAccount.watchedSafe) {
            ownerData.name = null;
            ownerData.email = null;
          }
          userAccount.owners.push(ownerData);
        });
        if (leftOutOwnersWalletAddresses.length > 0 || removeOutOwnersWalletAddresses.length > 0) {
          const accountList = [
            {
              accountName: userAccount.accountName,
              accountAddress: web3.toCheckSum(userAccount.accountAddress),
              owners: owners.map((owner) => ({ walletAddress: owner })),
              isImported: true,
              threshold: userAccount.threshold,
              networkId: parseInt(userAccount.networkId, 10),
              source: TRANSACTION.ORIGIN.SOURCE,
            },
          ];
          // this is to update the owners in the account table when syncing owners from blockchain
          await eventService.publishAppEvent(events.BULK_ACCOUNT_IMPORT, {
            body: { accounts: accountList },
            userId: loggedInUserId,
            walletAddress,
            organisationId,
            safeAddressesNetworkIds: [`${web3.toCheckSum(userAccount.accountAddress)}_${parseInt(userAccount.networkId, 10)}`],
            internalCall: true,
          });
        }
        formattedResponse.push({ accountId, ...userAccount });
      }
      return formattedResponse;
    };

    const getAccountDetails = async ({ user, accountAddresses }) => {
      const {
        walletAddress,
        id: loggedInUserId,
        organisation: { id: organisationId },
      } = user;

      // Get userOrgId from user_org table through orgId
      const userOrgDetails = await userOrganisationService.findUserOrganisationByOrgId(organisationId);
      const userOrgIdArr = userOrgDetails.map((e) => e.id);
      // Get complete details from user account org through userOrgId
      const userAccDetails = await userAccountOrganisationRepository.findUserAccountOrgByUserIdOrgId(userOrgIdArr);
      const accountIds = userAccDetails.map((userAccDetail) => userAccDetail.accountId);
      const networkIds = userAccDetails.map((userAccDetail) => userAccDetail.account.networkId);
      const orgAccountsMap = await organisationAccountService.getOrgAccountsMapByOrgId(organisationId);

      const v1Safes = await v1ApiService.getV1Safes({ walletAddress, networkIds });
      const { migrationAccountOrgMap, userSignatureMap } = await v1MigrationUtilService.getMigrationStatusMap({ accountIds });
      return _transformer({
        userAccDetails,
        walletAddress,
        accountAddressesNetworkIds: accountAddresses,
        organisationId,
        orgAccountsMap,
        loggedInUserId,
        migrationAccountOrgMap,
        userSignatureMap,
        v1Safes,
      });
    };

    const findOrgAccountByUserOrgIdAccountId = async (userOrganisationId, accountId) =>
      userAccountOrganisationRepository.findAccountByUserIdOrgId(userOrganisationId, accountId);

    const findAllUsersByAccountId = async (accountId) => {
      const userOrgAccountInstances = await userAccountOrganisationRepository.findUsersByAccountId(accountId);
      return userOrgAccountInstances.map((userOrgAccountInstance) => ({
        user: userOrgAccountInstance.user_organisation.user.get({ plain: true }),
      }));
    };

    const findAllOrganisationsByAccountId = async (accountId) => {
      const userOrgAccountInstances = await userAccountOrganisationRepository.findUsersByAccountId(accountId);
      return userOrgAccountInstances.map((userOrgAccountInstance) => userOrgAccountInstance.user_organisation.organisation.get({ plain: true }));
    };

    const getSafeOwnersByWalletAddress = async (walletAddress, organisationId) => {
      const [formattGnosisResponse, gnosisOwnersList, safeMap] = [[], [], new Map()];
      const coinshiftSafes = await userAccountOrganisationRepository.findAccountsByOrgId(organisationId);
      for (let coinshiftSafe of coinshiftSafes) {
        coinshiftSafe = coinshiftSafe.get({ plain: true });
        let orgAccount = await organisationAccountService.findOrganizationAccount(['id', 'accountName'], {
          accountId: coinshiftSafe.accountId,
          organisationId,
        });
        let accountName = ACCOUNT.NAME;
        if (orgAccount) {
          orgAccount = orgAccount.get({ plain: true });
          accountName = orgAccount?.accountName;
        }
        coinshiftSafe.account.accountName = accountName;
        safeMap.set(`${coinshiftSafe.account.accountAddress}_${coinshiftSafe.account.networkId}`, coinshiftSafe);
      }
      const accountDetails = await gnosisApiService.getOwnerSafes({ owners: walletAddress });
      // add gnosis safes to list
      for (const accounts of accountDetails) {
        if (accounts.safes) {
          for (const account of accounts.safes) {
            formattGnosisResponse.push({
              accountId: safeMap.get(`${account}_${accounts.networkId}`)?.id ?? null,
              accountAddress: account,
              networkId: accounts.networkId,
              accountName: safeMap.get(`${account}_${accounts.networkId}`)?.account?.accountName ?? ACCOUNT.NAME,
              threshold: 0,
              owners: [],
              tokens: [],
              exist: safeMap.has(`${account}_${accounts.networkId}`),
              watchedSafe: false,
            });
            if (safeMap.has(`${account}_${accounts.networkId}`)) {
              safeMap.delete(`${account}_${accounts.networkId}`);
            }
            gnosisOwnersList.push({ safeAddress: account, networkId: accounts.networkId });
          }
        }
      }
      // add watchlisted safes to the list
      if (safeMap.size) {
        for (const [accountAddressNetworkId, coinshiftSafe] of safeMap.entries()) {
          const accountAddress = accountAddressNetworkId.split('_')[0];
          formattGnosisResponse.push({
            accountId: coinshiftSafe?.id ?? null,
            accountAddress,
            networkId: coinshiftSafe?.account?.networkId,
            accountName: coinshiftSafe?.account?.accountName,
            owners: [],
            tokens: [],
            exist: true,
            watchedSafe: false,
          });
          gnosisOwnersList.push({ safeAddress: accountAddress, networkId: coinshiftSafe?.account?.networkId });
        }
      }
      // get owners and threshold from gnosis
      const ownersMap = await gnosisService.getSafeOwners({ requests: gnosisOwnersList });
      const finalResponse = formattGnosisResponse.map(async (item) => {
        const { accountAddress, networkId } = item;
        const { owners, threshold } = ownersMap?.[accountAddress]?.[networkId] || [];
        const allActiveUsersInOrg = await userOrganisationRepository.findNonPendingUserInOrgByWalletAddress({
          organisationId,
          walletAddress: owners,
        });
        const formOwnerResponse = [];
        if (owners) {
          // TODO: don't do this
          for (const owner of owners) {
            const found = allActiveUsersInOrg.find((e) => e.user.walletAddress === owner);
            const foundUser = found?.user.get({ plain: true }) || { name: '', email: '', id: '' };
            formOwnerResponse.push({
              walletAddress: owner,
              ...foundUser,
            });
          }
        }
        item.owners.push(...formOwnerResponse);
        item.threshold = threshold;
        item.watchedSafe = !owners.includes(walletAddress);
        return item;
      });

      return Promise.all(finalResponse);
    };

    const getNetworkTokensForSafe = async ({ organisationId, accountAddress, networkIds, tokenPrice = {} }) => {
      const safeBalances = [];
      for (const networkId of networkIds) {
        const safeBalance = await updateAccountBalanceCacheEventHandler({
          data: {
            organisationId,
            accountAddress,
            networkId,
            tokenPrice,
          },
        });
        if (Object.keys(safeBalance).length) {
          safeBalances.push(safeBalance);
        }
      }
      return safeBalances;
    };

    const importSafe = async (data) => {
      const {
        body: { source, accounts },
        userId,
        walletAddress,
        organisationId,
        internalCall = false,
      } = data;
      const [safeAddressNetworkArr, safeAddressesNetworkIds] = [[], []];
      for (const account of accounts) {
        safeAddressNetworkArr.push({ safeAddress: account.accountAddress, networkId: account.networkId });
        safeAddressesNetworkIds.push(`${account.accountAddress}_${account.networkId}`);
      }
      const list = await gnosisService.getSafeOwners({ requests: safeAddressNetworkArr });
      const accountList = [];
      for (const [safeAddress, networkObj] of Object.entries(list)) {
        for (const [networkId, { owners, threshold }] of Object.entries(networkObj)) {
          const checkSumSafeAddress = web3.toCheckSum(safeAddress);
          if (!checkSumSafeAddress) continue;
          accountList.push({
            accountAddress: checkSumSafeAddress,
            owners: owners.map((owner) => ({ walletAddress: owner })),
            isImported: true,
            threshold,
            networkId: parseInt(networkId, 10),
            source,
          });
        }
      }
      await eventService.publishAppEvent(events.BULK_ACCOUNT_IMPORT, {
        body: { accounts: accountList },
        userId,
        walletAddress,
        organisationId,
        safeAddressesNetworkIds,
        internalCall,
      });
    };

    // this method is used to import accounts and invite members in one go
    const importAccountsAndInviteMembers = async (data) => {
      const {
        body: { accounts, source, invites },
        userId,
        walletAddress,
        organisationId,
      } = data;

      const [safeAddressNetworkArr, safeAddressesNetworkIds] = [[], []];

      const accountNameMap = new Map();
      for (const account of accounts) {
        accountNameMap.set(`${account.accountAddress}_${account.networkId}`, account.accountName);
        safeAddressNetworkArr.push({ safeAddress: account.accountAddress, networkId: account.networkId });
        safeAddressesNetworkIds.push(`${account.accountAddress}_${account.networkId}`);
      }

      const ownersList = await gnosisService.getSafeOwners({ requests: safeAddressNetworkArr });
      const accountList = [];
      for (const [safeAddress, networkObj] of Object.entries(ownersList)) {
        for (const [networkId, { owners, threshold }] of Object.entries(networkObj)) {
          const checkSumSafeAddress = web3.toCheckSum(safeAddress);
          if (!checkSumSafeAddress) continue;
          const accountName = accountNameMap.get(`${safeAddress}_${networkId}`) || ACCOUNT.NAME;
          accountList.push({
            accountName,
            accountAddress: checkSumSafeAddress,
            owners: owners.map((owner) => ({ walletAddress: owner })),
            isImported: true,
            threshold,
            networkId: parseInt(networkId, 10),
            source,
          });
        }
      }

      await eventService.publishAppEvent(events.BULK_ACCOUNT_IMPORT, {
        body: { accounts: accountList, invites },
        userId,
        walletAddress,
        organisationId,
        safeAddressesNetworkIds,
        internalCall: false,
      });
    };

    const bulkCreateAccountEventHandler = async ({ data }) => {
      const {
        body: { accounts, invites = [] },
        userId,
        walletAddress,
        organisationId,
        internalCall,
      } = data;

      await bulkCreateAccount({ body: { accounts, invites }, userId, walletAddress, organisationId, internalCall });
    };

    const createCallData = async (data) => {
      const {
        body: { source, accounts },
        userId,
        walletAddress,
        organisationId,
      } = data;

      const accountList = [];
      for (const account of accounts) {
        const ownersWalletAddress = account.owners.map((owner) => owner.walletAddress);
        const uniqueWalletAddress = new Set(ownersWalletAddress);
        if (ownersWalletAddress.length > uniqueWalletAddress.size) {
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Wallet addresses should be unique');
        }
        accountList.push({
          accountName: account.accountName,
          owners: account.owners,
          isImported: false,
          threshold: account.threshold,
          networkId: parseInt(account.networkId, 10),
          source,
        });
      }
      return bulkCreateAccount({
        body: { accounts: accountList },
        userId,
        walletAddress,
        organisationId,
        internalCall: false,
      });
    };

    const createNewCallData = async (data) => {
      const {
        body: { account },
      } = data;
      const ownersWalletAddress = account.owners.map((owner) => owner.walletAddress);
      const uniqueWalletAddress = new Set(ownersWalletAddress);
      if (ownersWalletAddress.length > uniqueWalletAddress.size) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Wallet addresses should be unique');
      }
      const callDataPromise = gnosisService.createSafeCallData({
        threshold: `${account.threshold}`,
        networkId: `${account.networkId}`,
        ownerAddresses: account.owners.map((owner) => web3.toCheckSum(owner.walletAddress)),
      });
      const callDataObj = await Promise.resolve(callDataPromise).catch((error) => {
        logger.info(`Error in creating call data :: ${error}`);
        throw error;
      });
      return callDataObj;
    };

    const getTransactionByAccountIdWithFilters = async (filters) => {
      // accountAddresses is networkid_accountAddress
      const accountAddresses = filters?.accountAddresses;
      const fetchedAccounts = await accountService.findAccountByAccountAddressesNetworkId(accountAddresses);
      // get transaction details
      filters.accountId = fetchedAccounts.map((fetchedAccount) => fetchedAccount.id);
      if (filters.accountId.length) {
        return transactionService.findAllTransactionsBy(filters);
      }
      return { count: 0, rows: [] };
    };

    const getTransactionsByOrgIdWithFilters = async (filters) => {
      const organisationId = filters?.organisationId;
      const fetchedAccounts = await userAccountOrganisationRepository.findAccountsByOrganisationId(organisationId);
      // get transaction details
      filters.accountId = fetchedAccounts.map((fetchedAccount) => fetchedAccount.accountId);
      if (filters.accountId.length) {
        const transactions = await transactionService.findAllTransactionsBy(filters);
        const rows = transactions?.rows ?? [];
        const executedByUserIds = rows
          .map((transactionRow) => transactionRow?.executedBy)
          .filter((executedBy) => executedBy)
          .map((executedBy) => executedBy?.id)
          .filter((id) => id);

        const userOrgDetails = await userOrganisationService.findUserOrgsByUserIdOrgId({
          organisationId,
          userId: executedByUserIds,
        });
        const userOrgStatuses = new Map(userOrgDetails.map((userOrg) => [userOrg.userId, userOrg.status]));
        for (const row of rows) {
          if (row?.executedBy?.id && userOrgStatuses.get(row?.executedBy?.id) !== 'CREATED') {
            row.executedBy.name = '';
            row.executedBy.email = '';
          }
        }

        return {
          count: transactions.count,
          rows,
        };
      }
      return { count: 0, rows: [] };
    };

    const _findOrCreateUserAccountOrganisation = async (data) => {
      const { accountId, userOrganisationId } = data;
      const userAccountOrg = await userAccountOrganisationRepository.findBy(['id', 'isActive'], {
        userOrganisationId,
        accountId,
      });
      if (!userAccountOrg) {
        await userAccountOrganisationRepository.create({ userOrganisationId, accountId });
      }
      await userAccountOrganisationRepository.update({ isActive: true }, accountId, userOrganisationId);
    };

    const deactiveUserAccountOrg = async (userOrganisationId, accountId) => {
      const userAccountOrg = await userAccountOrganisationRepository.findBy(['id'], { userOrganisationId, accountId });
      await userAccountOrganisationRepository.update({ isActive: false }, accountId, userOrganisationId);
      return userAccountOrg.get({ plain: true });
    };

    const changeThresholdOrManageUsers = async ({ data }) => {
      const loggedInUser = cls.getUserContext();
      const memberRole = await roleManagementService.getRoleByRoleName(USER_ROLES.MEMBER);
      const { operationType, operation, accountId, organisationId, transactionHash, transactionId, transactionType, account } = data;
      const eventName = NOTIFICATION_LIST.TRANSACTION_CONFIRMED;
      const contactArr = [];
      if (operationType === TRANSACTION.OPERATIONS.ADD_OWNER) {
        const { owner: walletAddress } = operation;
        logger.info(`Add Owner payload :: ${JSON.stringify(operation)}`);
        contactArr.push({ address: walletAddress, organisationId });
        await transaction(async () => {
          const user = await userService.findOrCreateUser({ walletAddress });
          const userOrg = await userOrganisationService.findOrCreateUserOrganisation({
            organisationId,
            userId: user.id,
            role: memberRole,
            status: ORGANISATION_STATUS.PENDING,
          });
          await _findOrCreateUserAccountOrganisation({
            accountId,
            organisationId,
            userId: user.id,
            userOrganisationId: userOrg.id,
          });
        })();
      } else if (operationType === TRANSACTION.OPERATIONS.REMOVE_OWNER) {
        const { owner: walletAddress } = operation;
        const user = await userService.findUserByWalletAddress(walletAddress);
        await transaction(async () => {
          // await userService.deactiveUser(user.id);
          // const { id: userOrganisationId } = await userOrganisationService.deactiveUserOrg(user.id, organisationId);
          const userOrg = await userOrganisationService.findUserOrgByUserIdOrgId(user.id, organisationId);
          const userOrganisationId = userOrg.id;
          await deactiveUserAccountOrg(userOrganisationId, accountId);
        })();
      } else if (operationType === TRANSACTION.OPERATIONS.REPLACE_OWNER) {
        const { newOwner, oldOwner } = operation;
        const user = await userService.findUserByWalletAddress(oldOwner);
        contactArr.push({ address: newOwner, organisationId });
        await transaction(async () => {
          // deactive
          // await userService.deactiveUser(user.id);
          // const { id: userOrganisationId } = await userOrganisationService.deactiveUserOrg(user.id, organisationId);
          // TODO @kamlesh
          const userOrganisation = await userOrganisationService.findUserOrgByUserIdOrgId(user.id, organisationId);
          const userOrganisationId = userOrganisation.id;
          await deactiveUserAccountOrg(userOrganisationId, accountId);
          // create new user
          const newUserCreated = await userService.findOrCreateUser({ walletAddress: newOwner });
          const userOrg = await userOrganisationService.findOrCreateUserOrganisation({
            organisationId,
            userId: newUserCreated.id,
            role: memberRole,
            status: ORGANISATION_STATUS.PENDING,
          });
          await _findOrCreateUserAccountOrganisation({
            accountId,
            organisationId,
            userId: newUserCreated.id,
            userOrganisationId: userOrg.id,
          });
        })();
      }
      contactArr.length > 0 && (await eventService.publishAppEvent(events.ADD_CONTACT, contactArr));

      await eventService.publishAppEvent(eventName, {
        account,
        user: loggedInUser,
        organisation: { id: organisationId },
        notificationType: notifications.NOTIFICATION_TYPES.PUSH,
        transactionHash,
        transactionId,
        transactionType,
        transaction: { id: transactionId, transactionType },
      });
      await eventService.publishAppEvent(eventName, {
        payload: {},
        account,
        user: loggedInUser,
        organisation: { id: organisationId },
        notificationType: notifications.NOTIFICATION_TYPES.SLACK,
        transactionHash,
        transactionId,
        transactionType,
        transaction: { id: transactionId, transactionType },
      });
    };

    const getAggregateBalanceOfOrganisation = async ({ organisationId, accountAddresses }) => {
      const userOrgAccount = await userAccountOrganisationRepository.findAccountsByOrganisationId(organisationId);
      const accountIds = await userAccountOrgUtilService.portfolioFilter({ userOrgAccount, accountAddresses });
      const accounts = await accountService.findAccountByAccountIds(accountIds);
      const [promises, finalResponseMap, response] = [[], {}, []];
      let [networkPrices, aggregateBalance] = [[], bigNumber.wrap(0)];

      const networkGroupedAccounts = _.groupBy(accounts, 'networkId');
      const networkIds = Object.keys(networkGroupedAccounts);
      const networkType = 'evm';
      // eslint-disable-next-line no-use-before-define
      const tokens = await getAllTokenWithOrgTokens({ organisationId, networkType, networkId: networkIds });
      // add native tokens
      for (const networkId of networkIds) {
        const nativeToken = await nativeTokenUtilService.getNativeTokenInfo(networkId);
        tokens.push(nativeToken);
      }

      const networkGroupedTokens = _.groupBy(tokens, 'networkId');
      const [tokenPricePromises, tokenPrice] = [[], {}];
      // get token prices
      for (const { networkId, address: tokenAddress } of Object.values(networkGroupedTokens).flat()) {
        tokenPricePromises.push(tokenPricesService.bulkPromisesByNetworkIdTokenAddress({ networkId, tokenAddress }));
      }
      const resolvedPricesPromises = await Promise.allSettled(tokenPricePromises);
      resolvedPricesPromises
        .filter((tokenPriceObj) => tokenPriceObj.status === 'fulfilled')
        .map((tokenPriceObj) => tokenPriceObj.value)
        .forEach((tokenPriceObj) => {
          if (!tokenPrice[tokenPriceObj.networkId]) {
            tokenPrice[tokenPriceObj.networkId] = {};
          }
          tokenPrice[tokenPriceObj.networkId][tokenPriceObj.tokenAddress] = tokenPriceObj.currentPrice;
        });

      const networkIdSet = new Set();
      accounts.forEach(({ accountAddress, networkId }) => {
        networkIdSet.add(networkId);
        promises.push(
          getNetworkTokensForSafe({
            organisationId,
            accountAddress,
            networkIds: [networkId],
            tokens: networkGroupedTokens[networkId],
            tokenPrice,
          })
        );
      });

      networkPrices = await Promise.all(promises);
      networkPrices = networkPrices?.flat() ?? [];
      networkPrices.forEach((tokenBalance) => {
        tokenBalance.balance.forEach((tokenItem) => {
          if (finalResponseMap?.[tokenBalance.networkId]?.[tokenItem.tokenInfo.address]) {
            let { fiatBalance, balance } = finalResponseMap?.[tokenBalance.networkId]?.[tokenItem.tokenInfo.address]?.balance ?? {};
            fiatBalance = bigNumber.add(fiatBalance, tokenItem.fiatBalance).toNumber();
            balance += tokenItem.balance;
            finalResponseMap[tokenBalance.networkId][tokenItem.tokenInfo.address].balance.fiatBalance = fiatBalance;
            finalResponseMap[tokenBalance.networkId][tokenItem.tokenInfo.address].balance.balance = balance;
          } else {
            if (!finalResponseMap?.[tokenBalance.networkId]) {
              finalResponseMap[tokenBalance.networkId] = {
                [tokenItem.tokenInfo.address]: {},
              };
            }
            finalResponseMap[tokenBalance.networkId][tokenItem.tokenInfo.address] = {
              networkId: tokenBalance.networkId,
              balance: tokenItem,
            };
          }
          aggregateBalance = bigNumber.add(aggregateBalance, tokenItem.fiatBalance).toNumber();
        });
      });
      for (const [networkId, tokensBalances] of Object.entries(finalResponseMap)) {
        const tempResponse = { networkId, balance: [] };
        for (const tokenBalance of Object.values(tokensBalances)) {
          tempResponse.balance.push(tokenBalance.balance);
        }
        response.push(tempResponse);
      }
      return {
        tokens: response,
        aggregateBalance,
        accounts,
        accountCount: accounts.length,
        networkCount: networkIdSet.size,
      };
    };
    const getNFTBalanceOfOrganisations = async ({ user, organisationId, accountAddresses = [] }) => {
      const accountIds = await organisationAccountRepository.findAllBy(['accountId'], {
        organisationId,
        isActive: true,
      });
      const accountIdList = accountIds.map((orgAccount) => orgAccount.get({ plain: true }).accountId);
      const accounts = await accountService.findAccountByAccountIds(accountIdList);
      const accountAddressList = accounts.map((accountObj) => {
        const { accountAddress, networkId } = accountObj.get({ plain: true });
        return `${networkId}_${accountAddress}`;
      });
      const tenantId = 'COINSHIFT_CORE'; // todo: add in live portfolio
      let filteredAccountAddressList = accountAddressList;
      if (accountAddresses.length > 0) {
        filteredAccountAddressList = accountAddressList.filter((addressString) => accountAddresses.includes(addressString));
      }
      const accountData = await getAccountDetails({ user, accountAddresses: filteredAccountAddressList });
      const accountHashMap = new Map();
      const orgAccounts = [];
      accountData.forEach((eachAccount) => {
        const hashKey = `${eachAccount.networkId}_${eachAccount.accountAddress}`;
        if (!accountHashMap.has(hashKey)) {
          accountHashMap.set(hashKey, eachAccount);
        }
        orgAccounts.push(hashKey);
      });
      const finalResponse = [];
      const headers = {
        'Content-Type': 'application/json',
        'x-client-id': config.livePortfolio.clientId,
        'x-client-secret': config.livePortfolio.clientSecret,
      };
      for (const accountAddress of orgAccounts) {
        let liveTrackingResponse = [];
        try {
          const response = await httpClient.get({
            url: `${config.livePortfolio.endpoint}/${URLS.LIVE_PORTFOLIO_SERVICE.NFT}/${URLS.LIVE_PORTFOLIO_SERVICE.portfolio}/${URLS.LIVE_PORTFOLIO_SERVICE.collection}?addresses=${accountAddress}`,
            headers,
          });
          logger.info(`Fetched live portfolio request data for accounts`);
          liveTrackingResponse = response.data.flat(2);
        } catch (error) {
          logger.error(`Failed to fetch live portfolio data`, error);
          throw new CustomError(FAILED_TO_GET_LIVE_PORTFOLIO_ERROR.code, FAILED_TO_GET_LIVE_PORTFOLIO_ERROR.status);
        }
        const accountMapping = liveTrackingResponse.map((liveTrackingObject) => {
          const { identifier } = liveTrackingObject;
          return {
            ...liveTrackingObject,
            account: accountHashMap.get(identifier),
          };
        });
        finalResponse.push(accountMapping);
      }
      return finalResponse.flat(2);
    };

    const getIncomingOutGoingBalanceOfOrganisation = async ({ organisationId, startDate, endDate, accountAddresses }) => {
      const userOrgAccount = await userAccountOrganisationRepository.findAccountsByOrganisationId(organisationId);
      const accountIds = await userAccountOrgUtilService.portfolioFilter({ userOrgAccount, accountAddresses });
      const incomingOutgoingTransactions = await transactionUtilService.getIncomingAndOutgoingTransactions(accountIds, startDate, endDate);
      let [incomingFiatValue, outGoingFiatValue] = [bigNumber.wrap(0), bigNumber.wrap(0)];
      for (const incomingOutgoingTransaction of incomingOutgoingTransactions) {
        const { transaction_operations: transactionOperations } = incomingOutgoingTransaction;
        for (const transactionOperation of transactionOperations) {
          const {
            details: { fiatBalance },
            type,
          } = transactionOperation;
          type === TRANSACTION.OPERATIONS.ERC20_OUTGOING && (outGoingFiatValue = bigNumber.add(outGoingFiatValue, fiatBalance));
          type === TRANSACTION.OPERATIONS.ERC20_INCOMING && (incomingFiatValue = bigNumber.add(incomingFiatValue, fiatBalance));
        }
      }
      return { outGoingFiatValue: outGoingFiatValue.toNumber(), incomingFiatValue: incomingFiatValue.toNumber() };
    };

    // this method gets all active token from network token clubbed with org_network_token
    const getAllTokenWithOrgTokens = async ({ organisationId, networkType, networkId }) => {
      if (!organisationId) {
        return networkTokenService.findAllByFilters({ networkType, networkId, isActive: true });
      }

      const orgTokens = await organizationNetworkTokenService.findOrganizationNetworkTokenByOrganisationId(organisationId);
      const orgTokenIdArray = orgTokens.map((orgToken) => orgToken.networkTokenId);
      const organisationNetworkTokens = await networkTokenService.findAllByFilters({ id: orgTokenIdArray });
      const tokens = await networkTokenService.findAllByFilters({ networkType, networkId, isActive: true });
      const filteredTokens = await tokens.filter((token) => !orgTokenIdArray.includes(token.id));
      return filteredTokens.concat(organisationNetworkTokens);
    };

    const getStreamsByOrgIdWithFilters = async (filters) => {
      const organisationId = filters?.organisationId;
      const fetchedAccounts = await userAccountOrganisationRepository.findAccountsByOrganisationId(organisationId);
      // get transaction details
      filters.accountId = fetchedAccounts.map((fetchedAccount) => fetchedAccount.accountId);
      if (filters.accountId.length) {
        const result = await streamPayoutService.findStreamsBy(filters);

        // Apply data privacy filter.
        result.rows.forEach((r) => {
          r.streams.forEach((strmObj) => {
            if (strmObj.transaction.organisationId === organisationId) {
              return strmObj;
            }
            strmObj.transaction.createdBy = strmObj.transaction.createdBy?.get({ plain: true });
            delete strmObj.transaction.createdBy?.email;
            delete strmObj.transaction.createdBy?.name;
            delete strmObj.transaction.executedBy?.name;
            delete strmObj.transaction.executedBy?.name;
            return strmObj;
          });
        });

        return result;
      }
      return { count: 0, rows: [] };
    };

    const nudgeUser = async ({ safeAddress, walletAddress, networkId }) => {
      walletAddress = web3.toCheckSum(walletAddress);
      safeAddress = web3.toCheckSum(safeAddress);
      const ownersMap = await gnosisService.getSafeOwners({ requests: { safeAddress, networkId } });
      const { owners } = ownersMap?.[safeAddress]?.[networkId] || [];
      if (!owners.includes(walletAddress)) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'User is not part of safe');
      }
      // get all org from safe address and network id
      const userObj = await userService.findUserByWalletAddress(walletAddress);
      if (!userObj) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'User does not exist');
      }
      const userId = userObj.id;
      const accountObj = await accountService.findAccountByAccountAddressAndNetworkId(safeAddress, networkId);
      if (!accountObj) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Account does not exist');
      }
      const accountId = accountObj.id;
      const usersOrgs = await userAccountOrganisationRepository.findInvitationAcceptedSignersByUserIdAccountId(userId, accountId);
      if (usersOrgs.length > 0) {
        return { nudge: true };
      }
      return { nudge: false };
    };

    return {
      changeThresholdOrManageUsers: eventService.subscribeToAppEvent([events.OWNER_OPERATION], changeThresholdOrManageUsers),
      bulkCreateAccount,
      createCallData,
      getAccountDetails,
      findOrgAccountByUserOrgIdAccountId,
      findAllUsersByAccountId,
      getSafeOwnersByWalletAddress,
      getNetworkTokensForSafe,
      importSafe,
      importAccountsAndInviteMembers,
      getTransactionByAccountIdWithFilters,
      findAllOrganisationsByAccountId,
      getTransactionsByOrgIdWithFilters,
      getAggregateBalanceOfOrganisation,
      getNFTBalanceOfOrganisations,
      getIncomingOutGoingBalanceOfOrganisation,
      updateAccountBalanceCacheEventHandler: eventService.subscribeToAppEvent(
        [events.UPDATE_ACCOUNT_BALANCE_CACHE],
        updateAccountBalanceCacheEventHandler
      ),
      bulkCreateAccountEventHandler: eventService.subscribeToAppEvent([events.BULK_ACCOUNT_IMPORT], bulkCreateAccountEventHandler),
      getStreamsByOrgIdWithFilters,
      nudgeUser,
      createNewCallData,
    };
  }
);
