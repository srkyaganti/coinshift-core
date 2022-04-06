const { omit, difference } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define(
  'userAccountOrganisationService',
  ({
    transactionDecorator: { transaction },
    gnosisApiService,
    web3,
    networkTokenService,
    getAccountBalancesMultiCall,
    transactionHistoryService,
    userService,
    userOrganisationService,
    userAccountOrganisationRepository,
    accountService,
    userAccountOrgUtilService,
    CustomError,
    constants: { ORGANISATION_STATUS, USER_ROLES, TRANSACTION, events, cacheKeys, CACHE_EXPIRY, RUNTIME_ERROR },
    logger,
    cache,
    roleManagementService,
    accountTokenBalanceService,
    eventService,
    gnosisService,
    transactionEntityActionLogService,
    transactionService,
    tokenPricesService,
    bigNumber,
    transactionUtilService,
    config,
  }) => {
    const _formUserOrganisationArr = ({ createdUsers, alreadyCreatedUsers, userOrgMap, organisationId, memberRole }) => {
      const [userOrganisationArr, alreadyUserOrganisationArr] = [[], []];
      // create new user organisation
      createdUsers.forEach((user) => {
        user = user.get({ plain: true });
        if (!userOrgMap.has(`${user.id}#${organisationId}`)) {
          userOrganisationArr.push({ userId: user.id, organisationId, roleId: memberRole?.id, status: ORGANISATION_STATUS.PENDING });
        }
      });
      // create user organisation with those users who are not associated with any org
      alreadyCreatedUsers.forEach((user) => {
        if (!userOrgMap.has(`${user.userId}#${organisationId}`)) {
          userOrganisationArr.push({ userId: user.userId, organisationId, roleId: memberRole?.id, status: ORGANISATION_STATUS.PENDING });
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

    const _formUserAccountOrganisationArr = ({
      createdUserOrganisations,
      alreadyCreatedUserOrganisations,
      userAccountOrgMap,
      createdAccount,
      creatorUserOrg,
      isImported,
    }) => {
      const userAccountOrganisationArr = [];
      // create new user account organisation
      createdUserOrganisations.forEach((createdUserOrganisation) => {
        createdUserOrganisation = createdUserOrganisation.get({ plain: true });
        if (!userAccountOrgMap.has(`${createdUserOrganisation.id}#${createdAccount.id}`)) {
          const isSigner = isImported || creatorUserOrg.id === createdUserOrganisation.id;
          userAccountOrganisationArr.push({ userOrganisationId: createdUserOrganisation.id, accountId: createdAccount.id, isSigner });
        }
      });
      // create new user account organisation who are not associated with any org or accounts
      alreadyCreatedUserOrganisations.forEach((alreadyCreatedUserOrganisation) => {
        const isSigner = isImported || creatorUserOrg.id === alreadyCreatedUserOrganisation.id;
        if (!userAccountOrgMap.has(`${alreadyCreatedUserOrganisation.id}#${createdAccount.id}`)) {
          userAccountOrganisationArr.push({ userOrganisationId: alreadyCreatedUserOrganisation.id, accountId: createdAccount.id, isSigner });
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
      for (const user of userMap.values()) {
        alreadyCreatedUserArr.push({ userId: user.id });
      }
      return { userArr, alreadyCreatedUserArr, contactArr };
    };

    const findAccountByAccountAddress = async ({ isImported, source, accountAddress, networkId, threshold }) => {
      if (accountAddress) {
        const accountCreated = await accountService.findOrCreateAccount({ networkId, accountAddress, threshold, source, isImported });
        return accountCreated;
      }
      const accountCreated = await accountService.createAccountWithoutAddress({ networkId, threshold, source, isImported });
      return accountCreated;
    };

    const bulkCreateAccount = async (data) => {
      const {
        body: { accounts },
        userId,
        walletAddress: creatorWalletAddress,
        organisationId,
      } = data;
      try {
        const memberRole = await roleManagementService.getRoleByRoleName(USER_ROLES.MEMBER);
        const [contactArr, callDataPromisesArr] = [[], {}];
        // create accounts
        let creatorUserOrg = await userOrganisationService.findUserOrgByUserIdOrgId(userId, organisationId);
        contactArr.push({ organisationId, address: creatorWalletAddress });
        if (!creatorUserOrg) {
          // edge case
          return null;
        }
        creatorUserOrg = creatorUserOrg.get({ plain: true });
        for (const account of accounts) {
          const { owners, isImported, threshold, networkId, source, accountAddress } = account;
          const walletAddresses = owners.map((owner) => web3.checkSum(owner.walletAddress));
          const callDataWalletAddress = Object.assign([], walletAddresses);
          // walletAddresses.push(creatorWalletAddress);
          const createdAccount = await findAccountByAccountAddress({ isImported, source, accountAddress, networkId, threshold });
          const accountId = createdAccount.id;
          const { userMap, userOrgMap, userAccountOrgMap } = await userAccountOrgUtilService.getUserOrgAccountInfoMapByWalletAddress({
            walletAddresses,
          });
          // Get all fresh rows to insert
          const userObj = _formUserArr({ owners, userMap, organisationId });
          const { userArr, alreadyCreatedUserArr } = userObj;
          contactArr.push(...userObj.contactArr);
          await transaction(async () => {
            // owners flow
            const createdUsers = await userService.bulkCreateUsers(userArr);
            // Get all fresh rows to insert
            const { userOrganisationArr, alreadyUserOrganisationArr } = _formUserOrganisationArr({
              createdUsers,
              alreadyCreatedUsers: alreadyCreatedUserArr,
              userOrgMap,
              organisationId,
              memberRole,
            });
            const createdUserOrganisations = await userOrganisationService.bulkCreateUserOrganisation(userOrganisationArr);
            // Get all fresh rows to insert
            const userAccountOrganisationArr = _formUserAccountOrganisationArr({
              createdUserOrganisations,
              alreadyCreatedUserOrganisations: alreadyUserOrganisationArr,
              userAccountOrgMap,
              createdAccount,
              creatorUserOrg,
              isImported,
            });
            await userAccountOrganisationRepository.bulkCreate(userAccountOrganisationArr);

            // creator flow
            const userOrg = await userOrganisationService.findOrCreateUserOrganisation({ userId, organisationId });
            await userAccountOrganisationRepository.bulkCreate([
              { userOrganisationId: userOrg.id, accountId: createdAccount.id, isSigner: callDataWalletAddress.includes(creatorWalletAddress) },
            ]);
          })();
          if (!isImported) {
            const callDataPromise = gnosisService.createSafeCallData({
              threshold: `${threshold}`,
              networkId: `${networkId}`,
              ownerAddresses: callDataWalletAddress,
            });
            callDataPromisesArr[accountId] = callDataPromise;
          } else if (!!accountAddress) {
            const accountTokenBalanceBody = { accounts: [accountAddress], networkType: 'evm' };
            // pull token balance
            await eventService.publishAppEvent(events.PULL_ACCOUNT_TOKEN_BALANCE, accountTokenBalanceBody);
            // pull past transactions
            await transactionHistoryService.pullTransactionHistoryBySafeAddress({ accountAddress });
          }
        }
        if (Object.keys(callDataPromisesArr).length) {
          const callDataObj = await Promise.all(Object.entries(callDataPromisesArr).map(async ([accountId, callData]) => [accountId, await callData]))
            .then(Object.values)
            .catch((err) => {
              logger.info(`Error while creating callData`, err.message);
              throw err;
            });
          const [transactionActionArr, response] = [[], []];
          for (const [accountId, callData] of callDataObj) {
            transactionActionArr.push({ entityId: accountId, entityType: 'ACCOUNT', callData, action: 'SAFE_CREATION', status: 'CREATED' });
            response.push({ entityId: accountId, ...callData });
          }
          await transactionEntityActionLogService.createBulkTransactionAction(transactionActionArr);
          // add contact
          await eventService.publishAppEvent(events.ADD_CONTACT, contactArr);
          return response;
        }
        return 'Bulk Accounts created successfully';
      } catch (error) {
        logger.error(`Error while creating accounts`, error);
        throw error;
      }
    };

    const _transformer = async (userAccDetails, walletAddress) => {
      const transformedResult = new Map();
      const [formattedResponse, accountIds] = [[], []];
      let accountTokenBalanceMap;
      const walletAddresses = userAccDetails.map((userAccDetail) => userAccDetail?.user_organisation?.user?.walletAddress);
      userAccDetails.forEach((userAccDetail) => {
        userAccDetail = userAccDetail.get({ plain: true });
        if (userAccDetail.user_organisation) {
          if (transformedResult.has(userAccDetail.accountId)) {
            const transformedResultObj = transformedResult.get(userAccDetail.accountId);
            transformedResultObj.owners.push({
              ...userAccDetail.user_organisation.user,
              role: userAccDetail.user_organisation.role_master.role,
              isSigner: userAccDetail.isSigner,
            });
          } else {
            const userAccountObj = {
              ...userAccDetail.account,
              owners: [
                {
                  ...userAccDetail.user_organisation.user,
                  role: userAccDetail.user_organisation.role_master.role,
                  isSigner: userAccDetail.isSigner,
                },
              ],
              watchedSafe: !walletAddresses.includes(walletAddress),
            };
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
      const userOrgDetails = await userOrganisationService.findUserOrganisationByOrgId(orgId);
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

    const findAllOrganisationsByAccountId = async (accountId) => {
      const userOrgAccountInstances = await userAccountOrganisationRepository.findUsersByAccountId(accountId);
      return userOrgAccountInstances.map((userOrgAccountInstance) => userOrgAccountInstance.user_organisation.organisation.get({ plain: true }));
    };

    const getSafeOwnersByWalletAddress = async (walletAddress) => {
      // const safes = await cache.get(cacheKeys.safeOwnersBlockchain(walletAddress));
      // if (safes) {
      //   return JSON.parse(safes);
      // }
      const [formattGnosisResponse, gnosisOwnersList, safeMap] = [[], [], new Map()];
      const coinshiftSafes = await userAccountOrganisationRepository.findAccountsByWalletAddress(walletAddress);
      for (const coinshiftSafe of coinshiftSafes) {
        safeMap.set(coinshiftSafe.account.accountAddress, coinshiftSafe);
      }
      const accountDetails = await gnosisApiService.getOwnerSafes({ owners: walletAddress });
      // add gnosis safes to list
      for (const accounts of accountDetails) {
        if (accounts.safes) {
          for (const account of accounts.safes) {
            formattGnosisResponse.push({
              accountAddress: account,
              networkId: accounts.networkId,
              threshold: 0,
              owners: [],
              tokens: [],
              exist: safeMap.has(account),
              watchedSafe: false,
            });
            if (safeMap.has(account)) {
              safeMap.delete(account);
            }
            gnosisOwnersList.push({ safeAddress: account, networkId: accounts.networkId });
          }
        }
      }
      // add watchlisted safes to the list
      if (safeMap.size) {
        for (const [accountAddress, coinshiftSafe] of safeMap.entries()) {
          const coinshiftWalletAddresses = [];
          formattGnosisResponse.push({
            accountAddress,
            networkId: coinshiftSafe?.account?.networkId,
            threshold: coinshiftSafe?.account?.threshold,
            owners: [],
            tokens: [],
            exist: true,
            watchedSafe: coinshiftWalletAddresses.includes(walletAddress),
          });
          gnosisOwnersList.push({ safeAddress: accountAddress, networkId: coinshiftSafe?.account?.networkId });
        }
      }
      // get owners and threshold from gnosis
      const ownersMap = await gnosisService.getSafeOwners({ requests: gnosisOwnersList });
      const result = formattGnosisResponse.map((item) => {
        const { accountAddress, networkId } = item;
        const { owners, threshold } = ownersMap?.[accountAddress]?.[networkId] || [];
        const formOwnerResponse = [];
        if (owners) {
          for (const owner of owners) {
            formOwnerResponse.push({ walletAddress: owner, isSigner: true });
          }
        }
        item.owners.push(...formOwnerResponse);
        item.threshold = threshold;
        item.watchedSafe = !owners.includes(walletAddress);
        return item;
      });
      // await cache.set(cacheKeys.safeOwnersBlockchain(walletAddress), JSON.stringify(result), CACHE_EXPIRY.SAFE_BLOCKCHAIN);
      return result;
    };

    const getNativeTokenInfo = (networkId) => {
      switch (networkId) {
        case 1:
          return {
            id: '1_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'ETH',
            name: 'Ethereum',
            decimal: 18,
            networkId: '1',
            sourceId: 'weth',
            address: '0x0000000000000000000000000000000000000000',
            logoUrl: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png?1595348880',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'weth',
            nativeTokenPriceNetworkId: '1',
            nativeTokenPriceTokenAddress: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
          };
        case 4:
          return {
            id: '4_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'ETH',
            name: 'Ethereum',
            decimal: 18,
            networkId: '4',
            sourceId: 'weth',
            address: '0x0000000000000000000000000000000000000000',
            logoUrl: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png?1595348880',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'weth',
            nativeTokenPriceNetworkId: '1',
            nativeTokenPriceTokenAddress: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
          };
        case 10:
          return {
            id: '10_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'OETH',
            name: 'Ethereum',
            decimal: 18,
            networkId: '10',
            sourceId: 'weth',
            address: '0x0000000000000000000000000000000000000000',
            logoUrl: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png?1595348880',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'weth',
            nativeTokenPriceNetworkId: '1',
            nativeTokenPriceTokenAddress: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
          };
        case 56:
          return {
            id: '56_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'BNB',
            name: 'BNB',
            decimal: 18,
            networkId: '56',
            sourceId: 'wbnb',
            address: '0x0000000000000000000000000000000000000000',
            logoUrl: 'https://assets.coingecko.com/coins/images/825/small/bnb-icon2_2x.png?1644979850',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'wbnb',
            nativeTokenPriceNetworkId: '57',
            nativeTokenPriceTokenAddress: '0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c',
          };
        case 137:
          return {
            id: '137_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'MATIC',
            name: 'Polygon',
            decimal: 18,
            networkId: '137',
            sourceId: 'matic',
            address: '0x0000000000000000000000000000000000000000',
            logoUrl: 'https://assets.coingecko.com/coins/images/4713/small/matic-token-icon.png?1624446912',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'matic',
            nativeTokenPriceNetworkId: '137',
            nativeTokenPriceTokenAddress: '0x0000000000000000000000000000000000001010',
          };
        case 43114:
          return {
            id: '43114_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'AVAX',
            name: 'Avalanche',
            decimal: 18,
            networkId: '43114',
            sourceId: 'avalanche-2',
            address: '0x0000000000000000000000000000000000000000',
            logoUrl: 'https://assets.coingecko.com/coins/images/12559/small/coin-round-red.png',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'avalanche-2',
            nativeTokenPriceNetworkId: '137',
            nativeTokenPriceTokenAddress: '0x2c89bbc92bd86f8075d1decc58c7f4e0107f286b',
          };
        case 42161:
          return {
            id: '42161_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'AETH',
            name: 'Ethereum',
            decimal: 18,
            networkId: '42161',
            sourceId: 'weth',
            address: '0x0000000000000000000000000000000000000000',
            logoUrl: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png?1595348880',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'weth',
            nativeTokenPriceNetworkId: '1',
            nativeTokenPriceTokenAddress: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
          };
        case 100:
          return {
            id: '100_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'XDAI',
            name: 'XDAI',
            decimal: 18,
            networkId: '100',
            sourceId: 'xdai',
            address: '0x0000000000000000000000000000000000000000',
            logoUrl: 'https://assets.coingecko.com/coins/images/11062/small/Identity-Primary-DarkBG.png?1638372986',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'xdai',
          };
        default:
          throw new Error(`Unsupported networkId`);
      }
    };

    const getNetworkTokensForSafe = async ({ accountAddress, networkIds }) => {
      const networkType = 'evm';
      const tokens = await networkTokenService.findAllByFilters({ networkType, networkId: networkIds });
      const allTokenInfo = await getAccountBalancesMultiCall.getAccountBalances([accountAddress], tokens);
      const safeBalance = [];
      for (const networkId of networkIds) {
        // const safeCacheBalance = await cache.get(cacheKeys.safeBalance(accountAddress, networkId));
        // if (safeCacheBalance) {
        //   safeBalance.push({ networkId, balance: JSON.parse(safeCacheBalance) });
        //   continue;
        // }
        const tokensInfo = allTokenInfo[accountAddress][networkId] ?? {};
        const [networkBalancesPromises, tokenPrice] = [[], {}];
        for (const [tokenAddress, balance] of Object.entries(tokensInfo)) {
          if (balance > 0) {
            logger.info(`Get balances and tokenInfo for account ${accountAddress} having networkId ${networkId} and tokenAddress ${tokenAddress}`);
            networkBalancesPromises.push(networkTokenService.setOrGetCacheByNetworkIdTokenAddress(networkId, tokenAddress));
            // TODO :: remove await
            const currentTokenPrice = await tokenPricesService.getPricesByNetworkIdTokenAddress({ networkId, tokenAddress });
            if (!tokenPrice[networkId]) {
              tokenPrice[networkId] = { [tokenAddress]: currentTokenPrice };
            } else {
              tokenPrice[networkId][tokenAddress] = currentTokenPrice;
            }
          }
        }
        if (networkBalancesPromises.length) {
          const resolvedPromises = await Promise.allSettled(networkBalancesPromises);
          const accountBalanceInfo = resolvedPromises
            .filter((networkBalances) => networkBalances.status === 'fulfilled')
            .map((networkBalances) => {
              const tokenObj = {};
              const sanitizedBalance = omit(['networkType', 'source'], networkBalances.value);
              tokenObj.tokenInfo = sanitizedBalance;
              tokenObj.balance = tokensInfo[sanitizedBalance.address];
              tokenObj.fiatConversion = tokenPrice?.[sanitizedBalance.networkId]?.[sanitizedBalance.address] ?? 0;
              tokenObj.fiatBalance = bigNumber.multiply(tokenObj.balance, tokenObj.fiatConversion).decimalPlaces(5).toNumber();
              return tokenObj;
            });

          // Temp implementation to get native token balance
          const rpcWeb3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
          const balance = rpcWeb3Instance.utils.fromWei(await rpcWeb3Instance.eth.getBalance(accountAddress));

          const nativeTokenInfo = getNativeTokenInfo(networkId);

          const { nativeTokenPriceNetworkId, nativeTokenPriceTokenAddress } = nativeTokenInfo;
          let nativeTokenPrice = 0;
          if (nativeTokenPriceNetworkId && nativeTokenPriceTokenAddress) {
            nativeTokenPrice = await tokenPricesService.getPricesByNetworkIdTokenAddress({
              networkId: nativeTokenPriceNetworkId,
              tokenAddress: nativeTokenPriceTokenAddress,
            });
          }

          accountBalanceInfo.push({
            tokenInfo: nativeTokenInfo,
            balance,
            fiatConversion: nativeTokenPrice,
            fiatBalance: bigNumber.multiply(balance, nativeTokenPrice).decimalPlaces(5).toNumber(),
          });

          accountBalanceInfo.length && safeBalance.push({ networkId, balance: accountBalanceInfo });
          await cache.set(cacheKeys.safeBalance(accountAddress, networkId), JSON.stringify(accountBalanceInfo), CACHE_EXPIRY.SAFE_BALANCE);
        }
      }

      return safeBalance;
    };

    const importSafe = async (data) => {
      const {
        body: { source, accounts },
        userId,
        walletAddress,
        organisationId,
      } = data;
      const [safeAddressNetworkArr, safeAddresses] = [[], []];
      for (const account of accounts) {
        safeAddressNetworkArr.push({ safeAddress: account.accountAddress, networkId: account.networkId });
        safeAddresses.push(account.accountAddress);
      }
      const list = await gnosisService.getSafeOwners({ requests: safeAddressNetworkArr });
      const accountList = [];
      for (const [safeAddress, networkObj] of Object.entries(list)) {
        for (const [networkId, { owners, threshold }] of Object.entries(networkObj)) {
          accountList.push({
            accountAddress: web3.checkSum(safeAddress),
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
        safeAddresses,
      });
    };

    const bulkCreateAccountEventHandler = async ({ data }) => {
      const {
        body: { accounts: accountList },
        userId,
        walletAddress,
        organisationId,
        safeAddresses,
      } = data;
      const allSafes = await userAccountOrganisationRepository.findAccountsByWalletAddress(walletAddress);
      const allSafesAddresses = allSafes.map((allSafe) => allSafe.account.accountAddress) ?? [];
      const diffAddresses = difference(allSafesAddresses, safeAddresses);
      logger.info(`Soft delete these addresses :: ${JSON.stringify(diffAddresses)}`);
      await bulkCreateAccount({ body: { accounts: accountList }, userId, walletAddress, organisationId });
      if (diffAddresses.length) {
        await accountService.markAccountAddressesAsDeactive(diffAddresses);
      }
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
          owners: account.owners,
          isImported: false,
          threshold: account.threshold,
          networkId: parseInt(account.networkId, 10),
          source,
        });
      }
      const result = await bulkCreateAccount({ body: { accounts: accountList }, userId, walletAddress, organisationId });
      return result;
    };

    const getTransactionByAccountIdWithFilters = async (filters) => {
      const accountAddresses = filters?.accountAddresses;
      const fetchedAccounts = await accountService.findAccountByAccountAddresses(accountAddresses);
      // get transaction details
      filters.accountId = fetchedAccounts.map((fetchedAccount) => fetchedAccount.id);
      if (filters.accountId.length) {
        return transactionService.findAllTransactionsBy(filters);
      }
      return { count: 0, rows: [] };
    };

    const getTransactionsByOrgIdWithFilters = async (filters) => {
      const accountAddresses = filters?.organisationId;
      const fetchedAccounts = await userAccountOrganisationRepository.findAccountsByOrganisationId(accountAddresses);
      // get transaction details
      filters.accountId = fetchedAccounts.map((fetchedAccount) => fetchedAccount.accountId);
      delete filters.organisationId;
      if (filters.accountId.length) {
        return transactionService.findAllTransactionsBy(filters);
      }
      return { count: 0, rows: [] };
    };

    const _findOrCreateUserAccountOrganisation = async (data) => {
      const { accountId, userOrganisationId } = data;
      let userAccountOrg = await userAccountOrganisationRepository.findBy(['id', 'isActive'], { userOrganisationId, accountId });
      if (!userAccountOrg) {
        await userAccountOrganisationRepository.create({ userOrganisationId, accountId, isSigner: true });
      } else {
        userAccountOrg = userAccountOrg.get({ plain: true });
      }
      await userAccountOrganisationRepository.update({ isActive: true }, accountId, userOrganisationId);
    };

    const deactiveUserAccountOrg = async (userOrganisationId, accountId) => {
      const userAccountOrg = await userAccountOrganisationRepository.findBy(['id'], { userOrganisationId, accountId });
      await userAccountOrganisationRepository.update({ isActive: false }, accountId, userOrganisationId);
      return userAccountOrg.get({ plain: true });
    };

    const changeThresholdOrManageUsers = async ({ data }) => {
      const { operationType, operation, accountId, organisationId } = data;
      if (operationType === TRANSACTION.OPERATIONS.ADD_OWNER) {
        const { owner: walletAddress, threshold } = operation;
        logger.info(`Add Owner payload :: ${JSON.stringify(operation)}`);
        await transaction(async () => {
          const user = await userService.findOrCreateUser({ walletAddress });
          const userOrg = await userOrganisationService.findOrCreateUserOrganisation({ organisationId, userId: user.id });
          await _findOrCreateUserAccountOrganisation({
            accountId,
            organisationId,
            userId: user.id,
            userOrganisationId: userOrg.id,
          });
          await accountService.captureThreshold({ accountId, threshold });
        })();
      } else if (operationType === TRANSACTION.OPERATIONS.CHANGE_THRESHOLD) {
        const { threshold } = operation;
        await accountService.captureThreshold({ accountId, threshold });
      } else if (operationType === TRANSACTION.OPERATIONS.REMOVE_OWNER) {
        const { owner: walletAddress, threshold } = operation;
        const user = await userService.findUserByWalletAddress(walletAddress);
        await transaction(async () => {
          await userService.deactiveUser(user.id);
          const { id: userOrganisationId } = await userOrganisationService.deactiveUserOrg(user.id, organisationId);
          await deactiveUserAccountOrg(userOrganisationId, accountId);
          await accountService.captureThreshold({ accountId, threshold });
        })();
      } else if (operationType === TRANSACTION.OPERATIONS.CHANGE_OWNER) {
        const { owner: walletAddress, threshold } = operation;
        const user = await userService.findUserByWalletAddress(walletAddress);
        await transaction(async () => {
          // deactive
          await userService.deactiveUser(user.id);
          const { id: userOrganisationId } = await userOrganisationService.deactiveUserOrg(user.id, organisationId);
          await deactiveUserAccountOrg(userOrganisationId, accountId);
          // create new user
          const newUserCreated = await userService.findOrCreateUser({ walletAddress });
          const userOrg = await userOrganisationService.findOrCreateUserOrganisation({ organisationId, userId: newUserCreated.id });
          await _findOrCreateUserAccountOrganisation({
            accountId,
            organisationId,
            userId: newUserCreated.id,
            userOrganisationId: userOrg.id,
          });
          await accountService.captureThreshold({ accountId, threshold });
        })();
      }
    };

    const getAggregateBalanceOfOrganisation = async ({ organisationId }) => {
      const userOrgAccount = await userAccountOrganisationRepository.findAccountsByOrganisationId(organisationId);
      const accountIds = userOrgAccount.map((account) => account.accountId);
      const accounts = await accountService.findAccountByAccountIds(accountIds);
      const response = [];
      let aggregateBalance = bigNumber.wrap(0);
      for (const { accountAddress, networkId } of accounts) {
        const tokenBalance = await getNetworkTokensForSafe({ accountAddress, networkIds: [networkId] });
        for (const networkToken of tokenBalance) {
          for (const tokenItem of networkToken.balance) {
            aggregateBalance = bigNumber.add(aggregateBalance, tokenItem.fiatBalance);
          }
        }
        response.push(...tokenBalance);
      }
      return { tokens: response, aggregateBalance: aggregateBalance.toNumber() };
    };

    const getIncomingOutGoingBalanceOfOrganisation = async ({ organisationId, startDate, endDate }) => {
      const userOrgAccount = await userAccountOrganisationRepository.findAccountsByOrganisationId(organisationId);
      const accountIds = userOrgAccount.map((account) => account.accountId);
      const incomingOutgoingTransactions = await transactionUtilService.getIncomingAndOutgoingTransactions(accountIds, startDate, endDate);
      const finalResponse = [];
      let [incomingFiatValue, outGoingFiatValue] = [bigNumber.wrap(0), bigNumber.wrap(0)];
      for (const incomingOutgoingTransaction of incomingOutgoingTransactions) {
        const {
          direction,
          account: { networkId },
          transaction_operations: transactionOperations,
        } = incomingOutgoingTransaction;
        for (const transactionOperation of transactionOperations) {
          const {
            details: {
              amount,
              token: { address: tokenAddress },
            },
          } = transactionOperation;
          const fiatConversion = await tokenPricesService.getPricesByNetworkIdTokenAddress({ tokenAddress, networkId });
          const fiatBalance = bigNumber.multiply(amount, fiatConversion).decimalPlaces(5).toNumber();
          direction === TRANSACTION.DIRECTION.OUTGOING && (outGoingFiatValue = bigNumber.add(outGoingFiatValue, fiatBalance));
          direction === TRANSACTION.DIRECTION.INCOMING && (incomingFiatValue = bigNumber.add(incomingFiatValue, fiatBalance));
          finalResponse.push({ direction, tokenAddress, tokenAmount: amount, fiatConversion, fiatBalance, networkId });
        }
      }
      return { balanceInfo: finalResponse, outGoingFiatValue: outGoingFiatValue.toNumber(), incomingFiatValue: incomingFiatValue.toNumber() };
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
      getTransactionByAccountIdWithFilters,
      findAllOrganisationsByAccountId,
      getTransactionsByOrgIdWithFilters,
      getAggregateBalanceOfOrganisation,
      getIncomingOutGoingBalanceOfOrganisation,
      bulkCreateAccountEventHandler: eventService.subscribeToAppEvent([events.BULK_ACCOUNT_IMPORT], bulkCreateAccountEventHandler),
    };
  }
);
