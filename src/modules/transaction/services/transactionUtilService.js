const { define } = require('src/containerHelper');
const { Op, fn, literal } = require('sequelize');
const _ = require('lodash');

module.exports = define(
  'transactionUtilService',
  ({
    transactionRepository,
    gnosisService,
    CustomError,
    logger,
    web3,
    utils,
    constants: { ACCOUNT, RUNTIME_ERROR, cacheKeys, events, TRANSACTION, networkTypes, ELIGIBLE_OWNER_MANAGEMENT_OPERATIONS, ZERO_ADDRESS },
    networkTokenService,
    config,
    userService,
    snapShotService,
    container,
    eventService,
    cache,
    date,
    bigNumber,
    gnosisApiTransactionsService,
  }) => {
    const ERC20_OPERATIONS = new Set([
      TRANSACTION.OPERATIONS.ERC20_INCOMING,
      TRANSACTION.OPERATIONS.ERC20_OUTGOING,
      TRANSACTION.OPERATIONS.ERC20_OUTGOING_DELEGATE,
      TRANSACTION.OPERATIONS.ERC20_APPROVE,
    ]);

    const SUPERFLUID_OPERATIONS = new Set([
      TRANSACTION.OPERATIONS.SUPER_TOKEN_OUTGOING_STREAM,
      TRANSACTION.OPERATIONS.SUPER_TOKEN_STOP_STREAM,
      TRANSACTION.OPERATIONS.SUPER_TOKEN_UPDATE_STREAM,
      TRANSACTION.OPERATIONS.SUPER_TOKEN_TRANSFER,
      TRANSACTION.OPERATIONS.SUPER_TOKEN_APPROVE,
      TRANSACTION.OPERATIONS.SUPER_TOKEN_TRANSFER_FROM,
      TRANSACTION.OPERATIONS.SUPER_TOKEN_INCREASE_ALLOWANCE,
      TRANSACTION.OPERATIONS.SUPER_TOKEN_DECREASE_ALLOWANCE,
    ]);

    const SWAP_OPERATIONS = new Set([TRANSACTION.OPERATIONS.SWAP]);

    const OTHER_OPERATIONS = new Set(
      Object.keys(TRANSACTION.OPERATIONS).filter(
        (e) =>
          !ELIGIBLE_OWNER_MANAGEMENT_OPERATIONS.includes(e) &&
          !ERC20_OPERATIONS.has(e) &&
          !SUPERFLUID_OPERATIONS.has(e) &&
          !SWAP_OPERATIONS.has(e) &&
          !Object.hasOwn(TRANSACTION.WALLET_CONNECT_OPERATION_TYPES, e) &&
          !Object.hasOwn(TRANSACTION.COINSHIFT_APPS_OPERATION_TYPES, e)
      )
    );

    const decorateTransferOperations = async ({ networkId, operations }) => {
      const tokenAddresses = Array.from(new Set(operations.map(({ tokenAddress }) => tokenAddress)));

      const nonNativeTokenAddress = tokenAddresses.filter((e) => e !== ZERO_ADDRESS);

      const tokens = await networkTokenService.findAllByFilters({
        networkType: networkTypes.EVM,
        networkId,
        address: nonNativeTokenAddress,
      });
      const supportedTokens = Object.fromEntries(tokens.map((token) => [token.address, token]));
      if (tokens.length < nonNativeTokenAddress.length) {
        const unsupportedTokens = tokenAddresses.filter((tokenAddress) => Object.prototype.hasOwnProperty.call(supportedTokens, tokenAddress));
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `${unsupportedTokens.join(', ')} tokens are not supported`);
      }
      return operations.map(({ type, to, amount, tokenAddress, metaInfo, ...rest }) => ({
        ...rest,
        type,
        to,
        amount,
        token: { address: tokenAddress, decimal: supportedTokens[tokenAddress]?.decimal ?? 18 }, // 18 for native token
        networkId,
        metaInfo,
      }));
    };

    const decoratePersonalSignOperations = ({ operations, networkId }) => {
      if (operations.length === 0) {
        return [];
      }

      if (operations.length > 1) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Only one message can be signed at a time');
      }

      return operations.map(({ type, rawData, ...rest }) => ({
        ...rest,
        type,
        data: rawData,
        value: 0,
        to: config.networks[networkId].signMessageLibContract,
        metaInfo: {}, // TODO: build metainfo
      }));
    };

    const decorateOwnerManagementOperations = async ({ operations }) => {
      if (operations.length === 0) {
        return [];
      }
      if (operations.length > 1) {
        throw new CustomError(
          RUNTIME_ERROR.code,
          RUNTIME_ERROR.status,
          `Only one of ${ELIGIBLE_OWNER_MANAGEMENT_OPERATIONS.join(', ')} can be done at a time`
        );
      }
      return operations;
    };

    const decorateStreamTransferOperations = async ({ networkId, operations }) => {
      const tokenAddresses = Array.from(new Set(operations.map(({ tokenAddress }) => tokenAddress)));
      const nonNativeTokenAddress = tokenAddresses.filter((e) => e !== ZERO_ADDRESS);

      const tokens = await networkTokenService.findAllByFilters({
        networkType: networkTypes.EVM,
        networkId,
        address: nonNativeTokenAddress,
      });
      const supportedTokens = Object.fromEntries(tokens.map((token) => [token.address, token]));
      if (tokens.length < nonNativeTokenAddress.length) {
        const unsupportedTokens = tokenAddresses.filter((tokenAddress) => Object.prototype.hasOwnProperty.call(supportedTokens, tokenAddress));
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `${unsupportedTokens.join(', ')} tokens are not supported`);
      }
      return operations.map(({ type, to, amount, tokenAddress, flowRate, metaInfo, flowType, interval, ...rest }) => ({
        ...rest,
        type,
        to,
        amount,
        token: {
          address: tokenAddress,
          decimal: supportedTokens[tokenAddress]?.decimal ?? 18,
          symbol: supportedTokens[tokenAddress]?.symbol,
        }, // 18 for native token
        networkId,
        metaInfo,
        flowRate,
        flowType,
        interval,
      }));
    };

    const decorateSwapOperations = async ({ networkId, operations }) => {
      const tokenAddressesSet = new Set(operations.map(({ path }) => path).flat(1));
      const tokenAddresses = Array.from(tokenAddressesSet);

      const nonNativeTokenAddress = tokenAddresses.filter((e) => e !== ZERO_ADDRESS);

      const tokens = await networkTokenService.findAllByFilters({
        networkType: networkTypes.EVM,
        networkId,
        address: nonNativeTokenAddress,
      });

      const supportedTokens = Object.fromEntries(tokens.map((token) => [token.address, token]));

      if (tokens.length < nonNativeTokenAddress.length) {
        const unsupportedTokens = tokenAddresses.filter((tokenAddress) => Object.prototype.hasOwnProperty.call(supportedTokens, tokenAddress));
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `${unsupportedTokens.join(', ')} tokens are not supported`);
      }

      return operations.map(
        ({ platform, rawTransaction, type, path, amountIn, amountInMaximum, amountOut, amountOutMinimum, deadline, recipient, ...rest }) => ({
          ...rest,
          platform,
          rawTransaction,
          type,
          path: path.map((tokenAddress) => ({
            address: tokenAddress,
            decimal: supportedTokens[tokenAddress]?.decimal ?? 18,
            symbol: supportedTokens[tokenAddress]?.symbol,
          })),
          amountIn: amountIn ? amountIn / 10 ** supportedTokens[path[0]].decimal : null,
          amountInMaximum: amountInMaximum ? amountInMaximum / 10 ** supportedTokens[path[0]].decimal : null,
          amountOut: amountOut ? amountOut / 10 ** supportedTokens[path[path.length - 1]].decimal : null,
          amountOutMinimum: amountOutMinimum ? amountOutMinimum / 10 ** supportedTokens[path[path.length - 1]].decimal : null,
          deadline,
          recipient,
        })
      );
    };

    const decorateOperations = async ({ networkId, operations }) => {
      operations = Array.isArray(operations) ? operations : [operations];

      // adding index to operations object to maintain ordering
      operations = operations.map((operation, index) => ({ ...operation, index }));

      const transferOperations = await decorateTransferOperations({
        networkId,
        operations: operations.filter(({ type }) => ERC20_OPERATIONS.has(type)),
      });

      const streamTransferOperations = await decorateStreamTransferOperations({
        networkId,
        operations: operations.filter(({ type }) => SUPERFLUID_OPERATIONS.has(type)),
      });
      const wallectConnectPersonalSignOperation = await decoratePersonalSignOperations({
        networkId,
        operations: operations.filter(({ type }) => [TRANSACTION.WALLET_CONNECT_OPERATION_TYPES.PERSONAL_SIGN].includes(type)),
      });

      const otherETHSendOperations = operations.filter(({ type }) =>
        [TRANSACTION.WALLET_CONNECT_OPERATION_TYPES.ETH_SEND_TRANSACTION, TRANSACTION.COINSHIFT_APPS_OPERATION_TYPES.ETH_SEND_TRANSACTION].includes(
          type
        )
      );

      const ownerManagementOperations = await decorateOwnerManagementOperations({
        networkId,
        operations: operations.filter(({ type }) => ELIGIBLE_OWNER_MANAGEMENT_OPERATIONS.includes(type)),
      });

      const swapOperations = await decorateSwapOperations({
        networkId,
        operations: operations.filter(({ type }) => SWAP_OPERATIONS.has(type)),
      });

      const remainingOperations = operations.filter(({ type }) => OTHER_OPERATIONS.has(type));

      const result = [
        ...transferOperations,
        ...ownerManagementOperations,
        ...streamTransferOperations,
        ...wallectConnectPersonalSignOperation,
        ...otherETHSendOperations,
        ...swapOperations,
        ...remainingOperations,
      ];
      if (result.length < operations.length) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `unsupported operations are added to the transaction`);
      }
      return _.sortBy(result, ['index']).map((e) => _.omit(e, ['index']));
    };

    const getTransactionNonce = async ({ account, networkId, organisationId }) => {
      const { id, accountAddress } = account;
      const coinshiftNonce = await transactionRepository.findLatestPendingNonceByOrganisationId(id, organisationId);
      const nonce = await gnosisService.getTransactionNonce({ safeAddress: accountAddress, networkId });

      try {
        const gnosisApiLatestTransaction = await gnosisApiTransactionsService.getLatestMultiSigTransaction({
          networkId,
          safeAddress: accountAddress,
        });
        logger.info(`coinshiftNonce :: ${coinshiftNonce} and blockchainNonce :: ${nonce}`);
        if (gnosisApiLatestTransaction) {
          const { nonce: gnosisApiNonce } = gnosisApiLatestTransaction;
          logger.info(`Gnosis Queued Nonce :: ${gnosisApiNonce}`);
          if (gnosisApiNonce > nonce) {
            return Math.max(gnosisApiNonce, coinshiftNonce) + 1;
          }
        }
      } catch (error) {
        logger.error(error);
      }

      return coinshiftNonce < nonce ? nonce : coinshiftNonce + 1;
    };

    const getAllTransactionHash = async (transactionHashes, accountId) => {
      const createdTransactionHashes = await transactionRepository.findAllBy(['transactionHash'], {
        transactionHash: transactionHashes,
        accountId,
      });
      return createdTransactionHashes.map((e) => e.get({ plan: true }).transactionHash);
    };

    const transactionExistsByHashAccountId = async (transactionHash, accountId) =>
      !!(await transactionRepository.findBy(['id'], { transactionHash, accountId }));

    const getIncomingAndOutgoingTransactions = async (accountIds, startDate, endDate) =>
      transactionRepository.findAllIncomingOutgoingTransactions(accountIds, startDate, endDate);

    const transactionSignatureVerification = async ({ signature, originalSignature, signingData, walletAddress, action, signingType }) => {
      const eipSafeTransactionHash = signingData?.eip712SigningStrategy?.[action]?.data;
      const safeTransactionHash = signingData?.defaultSigningStrategy?.[action]?.data;
      let finalSignature = originalSignature;
      try {
        let address = '';
        // for simple signin strategy
        if (signingType === 'simpleSign') {
          signature = utils.addPaddingToSignature(signature);
          safeTransactionHash && (address = web3.verify(safeTransactionHash, originalSignature));
          logger.info(
            `Signature verification recover for safeTransactionHash :: ${safeTransactionHash}  address :: ${address} and current user wallet address :: ${walletAddress}`
          );
        } else {
          address = web3.eipVerify(originalSignature, eipSafeTransactionHash);
          logger.info(
            `Signature verification recover for eipsafeTransactionHash :: ${eipSafeTransactionHash}  address :: ${address} and current user wallet address :: ${walletAddress}`
          );
        }
        if (address.toLowerCase() !== walletAddress.toLowerCase()) {
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Signature verification failed');
        }
        if (signingType === 'simpleSign' && address.toLowerCase() === walletAddress.toLowerCase()) {
          finalSignature = signature;
        }
      } catch (error) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Signature verification failed');
      }
      // return signature;
      return finalSignature;
    };

    const calculateTransactionFee = async (networkId, transactionHash) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      switch (networkId) {
        case 56: {
          const { gasPrice } = await web3RpcInstance.eth.getTransaction(transactionHash);
          const { gasUsed } = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
          const transactionFee = (gasPrice * gasUsed) / 10 ** 18;
          logger.info(`Transaction Fee for transactionHash :: ${transactionHash} is ${transactionFee}`);
          return transactionFee;
        }
        case 42161: {
          const { effectiveGasPrice, gasUsed } = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
          const transactionFee = (effectiveGasPrice * gasUsed) / 10 ** 18;
          logger.info(`Transaction Fee for transactionHash :: ${transactionHash} is ${transactionFee}`);
          return transactionFee;
        }
        case 10: {
          const transactionResponse = await web3RpcInstance.eth.getTransaction(transactionHash);
          const transactionReceiptResponse = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
          const { gasPrice } = transactionResponse;
          const { l1FeeScalar, l1GasPrice, l1GasUsed, gasUsed } = transactionReceiptResponse;
          const transactionFee = ((gasPrice / 10 ** 18) ** gasUsed + parseInt(l1GasPrice, 16) * parseInt(l1GasUsed, 16) * l1FeeScalar) / 10 ** 18;
          logger.info(`Transaction Fee for transactionHash :: ${transactionHash} is ${transactionFee}`);
          return transactionFee;
        }
        default: {
          const { effectiveGasPrice, gasUsed } = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
          const gasPrice = parseInt(effectiveGasPrice, 16);
          const gasUsedBn = web3.web3.utils.toBN(gasUsed);
          const gasPriceBn = web3.web3.utils.toBN(gasPrice);
          const transactionFees = web3.web3.utils.fromWei(gasUsedBn.mul(gasPriceBn), 'ether');
          const transactionFeesNumber = parseFloat(transactionFees);
          logger.info(`Transaction Fee for transactionHash :: ${transactionHash} is ${transactionFeesNumber}`);
          return transactionFeesNumber;
        }
      }
    };

    const _getTransactionRealTimeData = async ({ transactionInfo, owners, threshold, loggedInUserId, walletAddress, organisationId }) => {
      const {
        executionStatus,
        account: { networkId, accountAddress, accountName },
      } = transactionInfo;
      const { userOrganisationService } = container.cradle;
      transactionInfo.transaction_user_actions = transactionInfo.transaction_user_actions.filter((e) => owners.includes(e.user.walletAddress));
      transactionInfo.account.threshold = threshold;
      logger.info(`Owner list :: ${JSON.stringify(owners)}`);

      transactionInfo.createdBy = transactionInfo.createdBy ? await userService.findUserByUserId(transactionInfo.createdBy) : {};
      transactionInfo.initiatedBy = transactionInfo.initiatedBy ? await userService.findUserByUserId(transactionInfo.initiatedBy) : {};
      transactionInfo.proposedBy = transactionInfo.proposedBy ? await userService.findUserByUserId(transactionInfo.proposedBy) : {};
      transactionInfo.executedBy = transactionInfo.executedBy ? await userService.findUserByUserId(transactionInfo.executedBy) : {};
      const userActions = transactionInfo.transaction_user_actions;

      let users = await userService.findUsersAndOrgDetailsByWalletAddresses(owners, organisationId);
      const existingUsersWalletAddresses = users.map((e) => e.walletAddress);
      const existingUsersWalletAddressesSet = new Set(existingUsersWalletAddresses);
      const ownersUsersWalletAddressesSet = new Set(owners);
      const newUsersWalletAddresses = owners.filter((e) => !existingUsersWalletAddressesSet.has(e));
      const removedUserWalletAddresses = existingUsersWalletAddresses.filter((e) => !ownersUsersWalletAddressesSet.has(e));
      if (newUsersWalletAddresses.length > 0 || removedUserWalletAddresses.length > 0) {
        const accountList = [
          {
            accountName: accountName || ACCOUNT.NAME,
            accountAddress: web3.toCheckSum(accountAddress),
            owners: owners.map((owner) => ({ walletAddress: owner })),
            isImported: true,
            threshold,
            networkId: parseInt(networkId, 10),
            source: TRANSACTION.ORIGIN.SOURCE,
          },
        ];
        await eventService.publishAppEvent(events.BULK_ACCOUNT_IMPORT, {
          body: { accounts: accountList },
          userId: loggedInUserId,
          walletAddress,
          organisationId,
          safeAddressesNetworkIds: [`${web3.toCheckSum(accountAddress)}_${parseInt(networkId, 10)}`],
          internalCall: true,
        });
      }

      users = await userService.findUsersAndOrgDetailsByWalletAddresses(owners, organisationId);
      const userOrganisations = await userOrganisationService.findUserOrganisationByOrgId(organisationId);
      const userOrganisationList = userOrganisations.map((userOrganisation) => userOrganisation.userId);
      const transactionOrigin = transactionInfo.origin;
      for (const userAction of userActions) {
        const currentUser = users.find((signedUser) => signedUser.id === userAction.user.id);
        if (!!currentUser) {
          userAction.user.name =
            userOrganisationList.includes(userAction.user.id) && currentUser?.user_organisations?.[0]?.status === 'CREATED' ? currentUser.name : '';
          userAction.user.email =
            userOrganisationList.includes(userAction.user.id) && currentUser?.user_organisations?.[0]?.status === 'CREATED' ? currentUser.email : '';
        }
      }
      users = users && users.length ? users : [];
      newUsersWalletAddresses.forEach((newUserwalletAddress) => {
        users.push({ walletAddress: newUserwalletAddress });
      });

      // append pending users in user action object, dont do in listing
      if ([TRANSACTION.ORIGIN.COINSHIFT_CORE, TRANSACTION.ORIGIN.GNOSIS_API].includes(transactionOrigin)) {
        for (const currentUser of users) {
          const currentUserAction = userActions.filter((userAction) => userAction.user.id === currentUser.id);
          if (currentUserAction.length === 0) {
            userActions.push({
              signature: null,
              action:
                executionStatus === TRANSACTION.EXECUTION_STATUS.PROPOSAL
                  ? TRANSACTION.USER_ACTION_STATUS.PROPOSAL_PENDING
                  : TRANSACTION.USER_ACTION_STATUS.PENDING,
              user: {
                walletAddress: currentUser.walletAddress,
                name:
                  userOrganisationList.includes(currentUser.id) && currentUser?.user_organisations?.[0]?.status === 'CREATED' ? currentUser.name : '',
                email:
                  userOrganisationList.includes(currentUser.id) && currentUser?.user_organisations?.[0]?.status === 'CREATED'
                    ? currentUser.email
                    : '',
                id: currentUser.id,
                userStatus: currentUser?.user_organisations?.[0]?.status ?? 'PENDING',
              },
            });
          }
        }
      }
      logger.info(`User actions :: ${JSON.stringify(userActions)}`);
      transactionInfo.transaction_user_actions = userActions;
      return transactionInfo;
    };

    const createTransactionSnapshot = async ({ data }) => {
      const { loggedInUserId, walletAddress, owners, threshold, transactionId, organisationId } = data;
      let { transactionInfo } = data;
      if (!transactionInfo) {
        transactionInfo = await transactionRepository.findTransactionInfoByTransactionId(transactionId);
        transactionInfo = transactionInfo.get({ plain: true });
      }

      transactionInfo = await _getTransactionRealTimeData({
        transactionInfo,
        owners,
        threshold,
        loggedInUserId,
        walletAddress,
        organisationId,
      });
      if (
        [
          TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
          TRANSACTION.EXECUTION_STATUS.SUBMITTED,
          TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
          TRANSACTION.EXECUTION_STATUS.DISCARD,
          TRANSACTION.EXECUTION_STATUS.REJECTED,
        ].includes(transactionInfo.executionStatus)
      ) {
        await eventService.publishAppEvent(events.SNAPSHOT.CREATE.JSON, {
          entityId: transactionId,
          entityType: 'TRANSACTION',
          snapshot: {
            transaction_user_actions: transactionInfo.transaction_user_actions,
            createdBy: transactionInfo.createdBy,
            initiatedBy: transactionInfo.initiatedBy,
            proposedBy: transactionInfo.proposedBy,
            executedBy: transactionInfo.executedBy,
            account: { threshold },
          },
        });
      }
      return transactionInfo;
    };

    const getTransactionSnaphotOrRealTimeData = async ({
      transactionInfo,
      accountAddress,
      networkId,
      loggedInUserId,
      walletAddress,
      organisationId,
    }) => {
      const { userOrganisationService } = container.cradle;
      const { id: transactionId, origin } = transactionInfo;
      // user actions send only for coinshift transactions
      if ([TRANSACTION.ORIGIN.COINSHIFT_CORE, TRANSACTION.ORIGIN.GNOSIS_API].includes(origin)) {
        if (
          [
            TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
            TRANSACTION.EXECUTION_STATUS.SUBMITTED,
            TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
            TRANSACTION.EXECUTION_STATUS.DISCARD,
            TRANSACTION.EXECUTION_STATUS.REJECTED,
          ].includes(transactionInfo.executionStatus)
        ) {
          let snapshot = await snapShotService.getSnapShotByEntityIdEntityType({
            entityId: transactionId,
            entityType: 'TRANSACTION',
          });
          if (snapshot) {
            snapshot = JSON.parse(snapshot.snapshot);
            const userIds = snapshot.transaction_user_actions.map(({ user }) => user.id).filter((id) => !!id);
            const userOrgDetails = await userOrganisationService.findUserOrgsByUserIdOrgId({ organisationId, userId: userIds });
            const userOrgStatuses = new Map(userOrgDetails.map((userOrg) => [userOrg.userId, userOrg.status]));
            for (const snapShotUserAction of snapshot.transaction_user_actions) {
              if (userOrgStatuses.get(snapShotUserAction.user.id) !== 'CREATED') {
                snapShotUserAction.user.name = '';
                snapShotUserAction.user.email = '';
              }
            }
            // remove confidential data, such as name, email from user actions
            transactionInfo.transaction_user_actions = snapshot.transaction_user_actions;
            transactionInfo.createdBy = snapshot.createdBy;
            transactionInfo.initiatedBy = snapshot.initiatedBy;
            transactionInfo.proposedBy = snapshot.proposedBy;
            transactionInfo.executedBy = snapshot.executedBy;
            transactionInfo.account.threshold = snapshot.threshold;
            transactionInfo.ownersCount = snapshot.transaction_user_actions.length;
            return transactionInfo;
          }
          let safeDetails = await cache.get(cacheKeys.transactionTimeline(accountAddress, networkId));
          if (safeDetails) {
            safeDetails = JSON.parse(safeDetails);
            const { owners, threshold } = safeDetails;
            transactionInfo = await createTransactionSnapshot({
              data: { transactionInfo, loggedInUserId, walletAddress, owners, threshold, organisationId },
            });
            await cache.del(cacheKeys.transactionTimeline(accountAddress, networkId), 0);
            return transactionInfo;
          }
        }
        const safeOwnersResult = await gnosisService.getSafeOwners({
          requests: [
            {
              safeAddress: accountAddress,
              networkId,
            },
          ],
        });
        const { owners, threshold } = safeOwnersResult[accountAddress][networkId];
        transactionInfo.ownersCount = owners.length;
        transactionInfo = await _getTransactionRealTimeData({
          transactionInfo,
          owners,
          threshold,
          loggedInUserId,
          walletAddress,
          organisationId,
        });
      }
      // change transaction_user_actions, executedBy, proposedBy, initiatedBy, createdBy
      return transactionInfo;
    };

    const generateFilterWhereClause = (filters) => {
      const filtersArr = [];
      const ownerManagementOperations = [];
      // eslint-disable-next-line prefer-const
      for (let [key, filterItems] of Object.entries(filters)) {
        switch (key) {
          case 'assets': {
            const filterEntities = [];
            for (const filterItem of filterItems) {
              const [networkId, address] = filterItem.split('_');
              filterEntities.push({
                [Op.and]: [
                  // eslint-disable-next-line prefer-template
                  fn('JSON_CONTAINS', literal('`transaction_operations`.`details`'), '"' + address + '"', literal("'$.token.address'")),
                  literal(`\`account\`.\`network_id\`=${networkId}`),
                ],
              });
              // eslint-disable-next-line prefer-template
              // fn('JSON_CONTAINS', literal('`transaction_operations`.`details`'), '"' + filterItem + '"', literal("'$.token.address'"))
            }
            filtersArr.push({ [Op.or]: filterEntities });
            continue;
          }
          case 'tags': {
            const filterEntities = [];
            for (const filterItem of filterItems) {
              if (filterItem === 'untaggedTransactions') {
                filterEntities.push({ '$entity_tags->tag.id$': null });
              } else {
                filterEntities.push({ '$entity_tags->tag.id$': filterItem, '$entity_tags.is_active$': true });
              }
            }
            filtersArr.push({ [Op.or]: filterEntities });
            continue;
          }
          case 'transactionType': {
            const [transactionTypes, transactionalFilter, directionFilterArr] = [[], [], []];
            let filterEntities = [];
            let [isIncomingOrExchange, isOutgoingOperation, otherFilters, transactionTypeFilter] = [false, false, true, []];

            // owner Management filters
            for (const filterItem of filterItems) {
              if (
                [
                  TRANSACTION.TRANSACTION_TYPES.ADD_OWNER,
                  TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER,
                  TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER,
                  TRANSACTION.TRANSACTION_TYPES.CHANGE_THRESHOLD,
                ].includes(filterItem)
              ) {
                filterEntities.push({ $transaction_type$: filterItem });
              }
            }
            filterEntities.length > 0 && ownerManagementOperations.push({ [Op.or]: filterEntities });
            filterEntities = [];
            // mass payout / stream payout
            for (const filterItem of filterItems) {
              if (
                [
                  TRANSACTION.TRANSACTION_TYPES.MASS_PAYOUT,
                  TRANSACTION.TRANSACTION_TYPES.WALLET_CONNECT,
                  TRANSACTION.TRANSACTION_TYPES.COINSHIFT_APPS,
                  TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT,
                ].includes(filterItem)
              ) {
                otherFilters = false;
                filterEntities.push({ $transaction_type$: filterItem });
                transactionTypes.push(filterItem);
              }
            }
            // remove element from array
            filterItems = filterItems.filter((filter) => ['INCOMING', 'EXCHANGE', 'OUTGOING', 'UNKNOWN'].includes(filter));
            // mass payout / stream payout conjunction with incoming/outgoing/exchange, dont allow owner management filter mixed up with other transaction types
            for (const filterItem of filterItems) {
              transactionalFilter.push({ $transaction_type$: filterItem });
              if (transactionTypes.length > 0 && ['INCOMING', 'EXCHANGE', 'UNKNOWN'].includes(filterItem)) {
                const filterParamArr = [...filterEntities];
                otherFilters = false;
                const filteredQuery = { $transaction_type$: filterItem };
                filterParamArr.push(filteredQuery);
                isIncomingOrExchange = true;
                if (isOutgoingOperation && transactionTypeFilter.length > 0) {
                  const transactionTypeFilterClone = [...transactionTypeFilter];
                  transactionTypeFilter = [];
                  transactionTypeFilter.push({
                    [Op.or]: {
                      [Op.or]: [...transactionTypeFilterClone],
                      [Op.and]: filterEntities,
                    },
                  });
                } else {
                  transactionTypeFilter.push(filterParamArr);
                }
              } else if (transactionTypes.length > 0 && ['OUTGOING'].includes(filterItem)) {
                otherFilters = false;
                isOutgoingOperation = true;
                transactionTypeFilter.push({ [Op.or]: filterEntities });
              } else if (transactionTypes.length === 0 && ownerManagementOperations.length === 0) {
                if (directionFilterArr.length > 0) {
                  if (['OUTGOING'].includes(filterItem)) {
                    directionFilterArr[0].$transaction_type$.push([
                      TRANSACTION.TRANSACTION_TYPES.MASS_PAYOUT,
                      TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT,
                      TRANSACTION.TRANSACTION_TYPES.WALLET_CONNECT,
                      TRANSACTION.TRANSACTION_TYPES.COINSHIFT_APPS,
                      'OUTGOING',
                    ]);
                  }
                  if (['INCOMING', 'EXCHANGE', 'UNKNOWN'].includes(filterItem)) {
                    directionFilterArr[0].$transaction_type$.push(filterItem);
                  }
                } else {
                  if (['OUTGOING'].includes(filterItem)) {
                    directionFilterArr.push({
                      $transaction_type$: [TRANSACTION.TRANSACTION_TYPES.MASS_PAYOUT, TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT, 'OUTGOING'],
                    });
                  }
                  if (['INCOMING', 'EXCHANGE', 'UNKNOWN'].includes(filterItem)) {
                    directionFilterArr.push({ $transaction_type$: [filterItem] });
                  }
                }
              }
            }
            if (filterEntities.length === 0 && ownerManagementOperations.length === 0 && directionFilterArr.length > 0) {
              otherFilters = false;
              filtersArr.push(directionFilterArr);
            } else if (isOutgoingOperation && filterEntities.length > 0) {
              otherFilters = false;
              filtersArr.push({ [Op.or]: [...filterEntities] });
            } else {
              transactionTypeFilter.length > 0 && filtersArr.push({ [isOutgoingOperation ? Op.or : Op.and]: transactionTypeFilter });
              if ((!isIncomingOrExchange || !isOutgoingOperation) && filterEntities.length > 0) {
                filtersArr.push({ [Op.or]: [ownerManagementOperations, { [Op.or]: filterEntities }] });
              } else if (filterEntities.length > 0 && ownerManagementOperations.length > 0 && transactionalFilter.length > 0) {
                // show only owner filters
                otherFilters = false;
                filtersArr.push(ownerManagementOperations);
              } else if (ownerManagementOperations.length > 0 && transactionalFilter.length > 0) {
                otherFilters = false;
                filtersArr.push([...ownerManagementOperations, ...transactionalFilter]);
              } else if (ownerManagementOperations.length > 0 && transactionalFilter.length === 0 && filterEntities.length === 0) {
                otherFilters = false;
                filtersArr.push([...ownerManagementOperations]);
              }
            }
            // only incoming/exchange conjuction with outgoing only, dont allow owner management filter mixed up with other transaction types
            if (otherFilters) {
              filterEntities = [];
              for (const filterItem of filterItems) {
                const filteredQuery = { $transaction_type$: filterItem };
                filterEntities.push(filteredQuery);
              }
              filterEntities.length > 0 && filtersArr.push({ [Op.or]: filterEntities });
            }
            continue;
          }
          case 'to': {
            // account filter left out for incoming txs
            const filterEntities = [];
            for (const filterItem of filterItems) {
              // eslint-disable-next-line prefer-template
              filterEntities.push(fn('JSON_CONTAINS', literal('`transaction_operations`.`details`'), '"' + filterItem + '"', literal("'$.to'")));
            }
            filtersArr.push({ [Op.or]: filterEntities });
            continue;
          }
          case 'from': {
            // contact filter left out for incoming txs
            for (const [filterKey, filterItem] of filterItems.entries()) {
              if (filterItem.startsWith('ACCOUNT_')) {
                filterItems[filterKey] = filterItem.replace('ACCOUNT_', '');
              }
            }
            filtersArr.push({ accountId: filterItems });
            continue;
          }
          case 'startDate': {
            filterItems = new Date(Number(filterItems));
            filtersArr.push({ [Op.or]: [{ submittedAt: { [Op.gte]: filterItems } }, { executedAt: { [Op.gte]: filterItems } }] });
            continue;
          }
          case 'endDate': {
            filterItems = new Date(Number(filterItems));
            filtersArr.push({ [Op.or]: [{ submittedAt: { [Op.lte]: filterItems } }, { executedAt: { [Op.lte]: filterItems } }] });
            continue;
          }
          case 'transactionStatus': {
            filtersArr.push({ $execution_status$: { [Op.in]: filterItems } });
            continue;
          }
          case 'accountIds': {
            filtersArr.push({ accountId: filterItems });
            continue;
          }
          default:
            continue;
        }
      }
      return filtersArr;
    };

    const calculateStreamedAmount = ({ startStreamTimeStamp, streamedAmount, token, flowRate }) => {
      const duration = date.difference(startStreamTimeStamp, Date.now());
      streamedAmount = bigNumber.add(streamedAmount, bigNumber.wrap(duration * (flowRate / 10 ** 18)).toFixed(18)).toFixed(8);
      return streamedAmount;
    };

    const getCreateNotificationEventName = ({ transactionType, isProposal }) => {
      let eventName;
      if (isProposal) {
        eventName = events.NOTIFICATION.TRANSACTION.CREATE_PROPOSAL;
      } else if (TRANSACTION.TRANSACTION_TYPES.MASS_PAYOUT === transactionType) {
        eventName = events.NOTIFICATION.TRANSACTION.CREATE_TRANSACTION;
      } else if (
        [
          TRANSACTION.TRANSACTION_TYPES.ADD_OWNER,
          TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER,
          TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER,
          TRANSACTION.TRANSACTION_TYPES.CHANGE_THRESHOLD,
          TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT,
          TRANSACTION.TRANSACTION_TYPES.WALLET_CONNECT,
          TRANSACTION.TRANSACTION_TYPES.COINSHIFT_APPS,
        ].includes(transactionType)
      ) {
        eventName = transactionType;
      }

      return eventName;
    };

    // eslint-disable-next-line consistent-return
    const getTransactionExecutionStatusFromChain = async ({ gnosisContract, blockchainTransactions, transactionInfo, coinshiftNonce }) => {
      const blockchainTransaction = blockchainTransactions[0];
      if (blockchainTransaction) {
        const [
          { value: to },
          { value },
          { value: data },
          { value: operation },
          { value: safeTxGas },
          { value: baseGas },
          { value: gasPrice },
          { value: gasToken },
          { value: refundReceiver },
        ] = blockchainTransaction.decodedData.params;

        if (`${value}` === '0' && data === null) {
          return TRANSACTION.EXECUTION_STATUS.REJECTED;
        }

        const blockchainContractTransactionHash = await gnosisContract.methods
          .getTransactionHash(to, value, data ?? '0x', operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver, coinshiftNonce)
          .call();

        const {
          to: _to,
          value: _value,
          data: _data,
          operation: _operation,
          safeTxGas: _safeTxGas,
          baseGas: _baseGas,
          gasPrice: _gasPrice,
          gasToken: _gasToken,
          refundReceiver: _refundReceiver,
        } = transactionInfo.metadata.input[TRANSACTION.USER_ACTION_STATUS.APPROVE];

        let { contractTransactionHash } = transactionInfo.metadata.input[TRANSACTION.USER_ACTION_STATUS.APPROVE];

        if (!contractTransactionHash) {
          contractTransactionHash = await gnosisContract.methods
            .getTransactionHash(_to, _value, _data ?? '0x', _operation, _safeTxGas, _baseGas, _gasPrice, _gasToken, _refundReceiver, coinshiftNonce)
            .call();
        }

        if (contractTransactionHash === blockchainContractTransactionHash) {
          return TRANSACTION.EXECUTION_STATUS.SUCCESSFUL;
        }

        return TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE;
      }
      return TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE;
    };

    const getTransactionOrigin = (origin) => {
      switch (origin) {
        case 'COINSHIFT_CORE':
          return 'Coinshift';
        case 'COINSHIFT_CORE_V1':
          return 'Coinshift V1';
        default:
          return 'Gnosis';
      }
    };

    const isUserPartOfSafe = async ({ accountAddress, networkId, walletAddress }) => {
      const safeOwnersResult = await gnosisService.getSafeOwners({ requests: [{ safeAddress: accountAddress, networkId }] });
      const { owners } = safeOwnersResult[accountAddress][networkId];
      return owners.includes(walletAddress);
    };

    const getNotificationMessage = async ({ action, executionStatus, transactionType, userId, transactionDetails }) => {
      let userName = 'Someone';
      const isProposal = [TRANSACTION.EXECUTION_STATUS.PROPOSAL].includes(executionStatus);
      let proposalStatusWord = '';
      const proposalOrTransaction = isProposal ? 'proposal' : 'transaction';

      if (isProposal) {
        proposalStatusWord = isProposal ? 'initiated' : 'rejected';
      } else {
        switch (action) {
          case TRANSACTION.USER_ACTION_STATUS.APPROVE:
            proposalStatusWord = 'approved';
            break;
          case TRANSACTION.USER_ACTION_STATUS.REJECT:
            proposalStatusWord = 'rejected';
            break;
          case TRANSACTION.USER_ACTION_STATUS.PROPOSAL_APPROVE:
            proposalStatusWord = 'approved';
            break;
          case TRANSACTION.USER_ACTION_STATUS.PROPOSAL_DISCARD:
            proposalStatusWord = 'discarded';
            break;
          case TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE:
            proposalStatusWord = 'executed';
            break;
          case TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE:
            proposalStatusWord = 'reject executed';
            break;
          default:
            proposalStatusWord = '';
        }
      }
      const user = await userService.findUserByUserId(userId);
      if (user) {
        userName = user.name;
      }

      switch (transactionType) {
        case TRANSACTION.TRANSACTION_TYPES.ADD_OWNER: {
          return `${userName} has ${proposalStatusWord} a ${proposalOrTransaction} to add owner`;
        }
        case TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER: {
          return `${userName} has ${proposalStatusWord} a ${proposalOrTransaction} to remove owner`;
        }
        case TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER: {
          return `${userName} has ${proposalStatusWord} a ${proposalOrTransaction} to replace owner`;
        }
        case TRANSACTION.TRANSACTION_TYPES.CHANGE_THRESHOLD: {
          return `${userName} has ${proposalStatusWord} a ${proposalOrTransaction} to change account threshold`;
        }
        case TRANSACTION.TRANSACTION_TYPES.WALLET_CONNECT: {
          let walletConnectSuffix = 'with WalletConnect';
          if (transactionDetails && transactionDetails.metadata?.appMeta) {
            const { name } = transactionDetails.metadata.appMeta;
            if (name) {
              walletConnectSuffix = `with ${name} via WalletConnect`;
            }
          }
          return `${userName} has ${proposalStatusWord} a ${proposalOrTransaction} to interact ${walletConnectSuffix}`;
        }
        case TRANSACTION.TRANSACTION_TYPES.COINSHIFT_APPS: {
          let coinshiftAppsSuffix = 'with Coinshift Apps';
          if (transactionDetails && transactionDetails.metadata?.appMeta) {
            const { name } = transactionDetails.metadata.appMeta;
            if (name) {
              coinshiftAppsSuffix = `with ${name} via Coinshift Apps`;
            }
          }
          return `${userName} has ${proposalStatusWord} a ${proposalOrTransaction} to interact ${coinshiftAppsSuffix}`;
        }
        case TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT:
        default:
          return undefined;
      }
    };

    return {
      decorateOperations,
      getTransactionNonce,
      getAllTransactionHash,
      getIncomingAndOutgoingTransactions,
      transactionSignatureVerification,
      calculateTransactionFee,
      createTransactionSnapshot: eventService.subscribeToAppEvent([events.SNAPSHOT.TRANSACTION], createTransactionSnapshot),
      getTransactionSnaphotOrRealTimeData,
      generateFilterWhereClause,
      calculateStreamedAmount,
      getCreateNotificationEventName,
      getTransactionExecutionStatusFromChain,
      getTransactionOrigin,
      isUserPartOfSafe,
      transactionExistsByHashAccountId,
      getNotificationMessage,
    };
  }
);
