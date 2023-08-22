const { define } = require('src/containerHelper');

module.exports = define(
  'transactionHashService',
  ({
    CustomError,
    constants: { RUNTIME_ERROR, events, TRANSACTION, notifications, NOTIFICATION_LIST },
    logger,
    web3Listener,
    config,
    web3,
    eventService,
    accountService,
    transactionEntityActionLogService,
    transactionRepository,
    transactionOperationService,
    transactionUtilService,
    lock,
    cls,
    streamPayoutService,
    gnosisService,
  }) => {
    const captureTransactionAccountAddress = async ({ data }) => {
      const { transactionHash, entityId, walletAddress, organisationId, userId } = data;
      const transactionAction = await transactionEntityActionLogService.findTransactionActionById(entityId);
      // TODO: validate callData with our callData
      if (!transactionAction) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You are not allowed to perform this action');
      }
      if (transactionAction.entityType === 'ACCOUNT') {
        const accountInfo = await accountService.findAccountByAccountId(entityId);
        if (!accountInfo) {
          logger.error(`Account not exist for given ${entityId}`);
          return;
        }
        const { networkId } = accountInfo;
        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        const startBlockNumber = (await web3RpcInstance.eth.getBlockNumber()) - 10; // for safety, please decrease block number if not mined
        await accountService.captureTransactionHash({ data: { id: entityId, transactionHash } });
        await transactionEntityActionLogService.executeTransactionAction(entityId);
        const accountAddressBody = {
          startBlockNumber,
          entityType: transactionAction.entityType,
          entityId,
          transactionHash,
          metadata: transactionAction.metadata,
          walletAddress,
          organisationId,
        };

        const notificationBody = {
          transactionHash,
          organisationId,
          userId,
          account: accountInfo,
          notificationType: notifications.NOTIFICATION_TYPES.PUSH,
        };
        await eventService.publishAppEvent(events.CAPTURE_ACCOUNT_ADDRESS, accountAddressBody);
        await eventService.publishAppEvent(events.NOTIFICATION.SAFE.SAFE_CREATION_REQUEST_SUBMISSION, notificationBody);
      }
    };

    const captureReceiptByTransactionHashHandler = async ({ data }) => {
      const { entityType, entityId, transactionHash, metadata, organisationId } = data;
      logger.info(`Collect receipt for transaction hash ${transactionHash} for entityId ${entityId} of entityType ${entityType}`);
      let accountInfo = await accountService.findAccountByAccountId(entityId);
      if (!accountInfo) {
        logger.error(`Account not exist for given ${entityId}`);
        return;
      }
      if (!!accountInfo.accountAddress) {
        logger.error(`Account address already captured for ${entityId}`);
        return;
      }
      accountInfo = accountInfo.get({ plain: true });
      const jobLock = await lock.constructRedisLock();
      try {
        await lock.lockResource(jobLock, transactionHash, 300000); // 5 minutes locking
      } catch (error) {
        logger.warn(`${transactionHash} is still processing`, error);
        return;
      }
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[metadata.defaultSigningStrategy.defaultAction.networkId].networkRpcUrl);
      const response = await web3Listener.getTransactionReceipt({
        transactionHash,
        web3RpcInstance,
      });

      logger.info(`Account Address for entityId :: ${entityId} is ${JSON.stringify(response)}`);
      const accountAddress = response?.logs[0]?.address;
      if (accountAddress !== '0x0000000000000000000000000000000000001010') {
        await accountService.addAccountAddress({ accountAddress, transactionHash, networkId: accountInfo.networkId });
        await transactionEntityActionLogService.completeTransactionAction(entityId);
        // Exceptional use cases
        if (entityType === 'ACCOUNT' && !!accountAddress) {
          const accountTokenBalanceBody = { accounts: [accountAddress], networkType: 'evm', networkId: accountInfo.networkId };
          await eventService.publishAppEvent(events.PULL_ACCOUNT_TOKEN_BALANCE, accountTokenBalanceBody);
          const ownerResult = await gnosisService.getSafeOwners({ requests: { safeAddress: accountAddress, networkId: accountInfo.networkId } });
          await eventService.publishAppEvent(events.NOTIFICATION.SAFE.CREATE_SAFE, {
            payload: {
              entityId: accountInfo.id,
              transactionHash,
              source: 'COINSHIFT',
              accounts: [
                {
                  networkId: accountInfo.networkId,
                  owners: ownerResult[accountInfo.networkId]?.owners,
                  threshold: ownerResult[accountInfo.networkId]?.threshold,
                },
              ],
            },
            user: { id: accountInfo.createdBy },
            networkId: accountInfo.networkId,
            account: { ...accountInfo, accountAddress },
            organisation: { id: organisationId },
            transaction: {},
            notificationType: notifications.NOTIFICATION_TYPES.SLACK,
          });
          // create safe notification
          await eventService.publishAppEvent(events.NOTIFICATION.SAFE.CREATE_SAFE, {
            userId: accountInfo.createdBy,
            networkId: accountInfo.networkId,
            account: { ...accountInfo, accountAddress },
            organisationId,
            notificationType: notifications.NOTIFICATION_TYPES.PUSH,
          });
        }
      }
    };

    const captureReceiptByTransactionHashHandlerAsync = async ({ data }) => {
      const {
        entityType,
        entityId,
        account: { networkId },
        userId,
        invites,
        transactionHash,
        walletAddress,
        organisationId,
        accountInfo,
      } = data;

      logger.info(`captureReceiptByTransactionHashHandlerAsync:: ${JSON.stringify(data)}`);

      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      logger.info(`Collect receipt for transaction hash ${transactionHash} for entityId ${entityId} of entityType ${entityType}`);

      if (!accountInfo) {
        logger.error(`Account not exist for given ${entityId}`);
        return;
      }
      if (!!accountInfo.accountAddress) {
        logger.error(`Account address already captured for ${entityId}`);
        return;
      }

      const jobLock = await lock.constructRedisLock();
      try {
        await lock.lockResource(jobLock, transactionHash, 300000); // 5 minutes locking
      } catch (error) {
        logger.warn(`${transactionHash} is still processing`, error);
        return;
      }
      const response = await web3Listener.getTransactionReceipt({
        transactionHash,
        web3RpcInstance,
      });

      logger.info(`Account Address for entityId :: ${entityId} is ${JSON.stringify(response)}`);
      const accountAddress = response?.logs[0]?.address;
      if (accountAddress !== '0x0000000000000000000000000000000000001010') {
        await accountService.addAccountAddress({ accountAddress, transactionHash, networkId: accountInfo.networkId });
        // Exceptional use cases
        if (entityType === 'ACCOUNT' && !!accountAddress) {
          const accountTokenBalanceBody = { accounts: [accountAddress], networkType: 'evm', networkId: accountInfo.networkId };
          await eventService.publishAppEvent(events.PULL_ACCOUNT_TOKEN_BALANCE, accountTokenBalanceBody);
          const ownerResult = await gnosisService.getSafeOwners({ requests: { safeAddress: accountAddress, networkId: accountInfo.networkId } });

          const accounts = [
            {
              ...data.account,
              accountAddress,
              networkId: accountInfo.networkId,
              organisationId,
              isImported: false, // to skip existing calldata generation logic in bulkAccountImport
            },
          ];
          await eventService.publishAppEvent(events.BULK_ACCOUNT_IMPORT, {
            body: {
              accounts,
              invites,
            },
            userId,
            walletAddress,
            organisationId,
            internalCall: true,
          });

          await eventService.publishAppEvent(events.NOTIFICATION.SAFE.CREATE_SAFE, {
            payload: {
              entityId: accountInfo.id,
              transactionHash,
              source: 'COINSHIFT',
              accounts: [
                {
                  networkId: accountInfo.networkId,
                  owners: ownerResult[accountInfo.networkId]?.owners,
                  threshold: ownerResult[accountInfo.networkId]?.threshold,
                },
              ],
            },
            user: { id: accountInfo.createdBy },
            networkId: accountInfo.networkId,
            account: { ...accountInfo, accountAddress },
            organisation: { id: organisationId },
            transaction: {},
            notificationType: notifications.NOTIFICATION_TYPES.SLACK,
          });

          // create safe notification
          await eventService.publishAppEvent(events.NOTIFICATION.SAFE.CREATE_SAFE, {
            userId: accountInfo.createdBy,
            networkId: accountInfo.networkId,
            account: { ...accountInfo, accountAddress },
            organisationId,
            notificationType: notifications.NOTIFICATION_TYPES.PUSH,
          });
        }
      }
    };

    /**
     * This method is used to capture the transaction hash for the create safe transaction
     * and invite users to the organisation
     */
    const captureTransactionAccountAddressAndInviteUsers = async ({ data }) => {
      const {
        transactionHash,
        account: { networkId },
        invites = [],
        source,
        organisationId,
        userId,
      } = data;
      // TODO:  include the calldata metadata in the request both BE and FE and save in DB for debugging in future.

      // add account without address
      const account = await accountService.createAccountWithoutAddress({ networkId, source, isImported: false, transactionHash });
      logger.info(`Created Account ::  ${JSON.stringify({ account })}`);
      const notificationBody = {
        transactionHash,
        organisationId,
        userId,
        account,
        notificationType: notifications.NOTIFICATION_TYPES.PUSH,
      };

      const accountBody = { ...data, invites, entityId: account.id, accountInfo: account, entityType: 'ACCOUNT' };

      await eventService.publishAppEvent(events.CAPTURE_ACCOUNT_ADDRESS_ASYNC, accountBody);
      await eventService.publishAppEvent(events.NOTIFICATION.SAFE.SAFE_CREATION_REQUEST_SUBMISSION, notificationBody);
    };

    const captureTransactionHash = async ({ data }) => {
      logger.info(`Fetching transaction status from blockchain for transaction id ${data.transactionId} started`);

      const { transactionId, transactionHash, networkId, loggedInUser, action, owners, threshold } = data;

      let transactionDetails = await transactionRepository.findBy(
        ['id', 'accountId', 'executionStatus', 'metadata', 'transactionType', 'organisationId'],
        {
          id: transactionId,
        }
      );

      if (!transactionDetails) {
        logger.error(`Transaction not exist for given ${transactionId}`);
        return;
      }

      transactionDetails = transactionDetails.get({ plain: true });

      const accountInfo = await accountService.findAccountByAccountId(transactionDetails.accountId);
      if (!accountInfo) {
        logger.error(`Account not exist for given ${transactionId.accountId}`);
        return;
      }

      if (transactionDetails.executionStatus !== TRANSACTION.EXECUTION_STATUS.SUBMITTED) {
        logger.warn(`Transaction is marked as ${transactionDetails.executionStatus}`);
        return;
      }

      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      try {
        const transactionReceipt = await web3Listener.getTransactionReceipt({
          transactionHash,
          web3RpcInstance,
          safeAddress: accountInfo.accountAddress,
        });

        const { status: transactionReceiptStatus } = transactionReceipt;

        logger.info(`Transaction receipt status for transaction id ${transactionId} is ${transactionReceiptStatus}`);

        let txnStatus = TRANSACTION.EXECUTION_STATUS.FAILED;
        let eventName = NOTIFICATION_LIST.TRANSACTION_FAILED;

        if (transactionReceiptStatus) {
          if (action === TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE) {
            txnStatus = TRANSACTION.EXECUTION_STATUS.REJECTED;
            eventName = NOTIFICATION_LIST.TRANSACTION_CONFIRMED;
          } else if (action === TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE) {
            txnStatus = TRANSACTION.EXECUTION_STATUS.SUCCESSFUL;
            eventName = NOTIFICATION_LIST.TRANSACTION_CONFIRMED;
          }
        }

        const transactionFeesNumber = await transactionUtilService.calculateTransactionFee(networkId, transactionHash);

        const blockData = await web3RpcInstance.eth.getBlock(transactionReceipt.blockNumber);

        const updateTransactionData = {
          executionStatus: txnStatus,
          transactionFee: transactionFeesNumber,
          metadata: transactionDetails.metadata,
          executedBy: loggedInUser.id,
          executedAt: new Date(blockData.timestamp * 1000),
        };
        await transactionRepository.update(updateTransactionData, transactionId);

        if (txnStatus === TRANSACTION.EXECUTION_STATUS.SUCCESSFUL) {
          await transactionOperationService.syncOwnerManagement({
            transactionHash,
            transaction: transactionDetails,
            account: { id: transactionDetails.accountId, networkId, name: accountInfo.name, accountAddress: accountInfo.accountAddress },
          });
          if (transactionDetails.transactionType === TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT) {
            const transactionOperations = await transactionOperationService.findTransferOperationsByTransactionId({
              transactionId: transactionDetails.id,
            });
            transactionDetails.executedAt = updateTransactionData.executedAt;
            await streamPayoutService.createStreamPayouts({
              sender: transactionDetails.accountId,
              accountInfo,
              transactionOperations,
              loggedInUser,
              networkId,
              transactionDetails,
            });
          }
        }
        // transaction approve execute
        if (
          ([
            TRANSACTION.TRANSACTION_TYPES.ADD_OWNER,
            TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER,
            TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER,
            TRANSACTION.TRANSACTION_TYPES.CHANGE_THRESHOLD,
            TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT,
            TRANSACTION.TRANSACTION_TYPES.WALLET_CONNECT,
            TRANSACTION.TRANSACTION_TYPES.COINSHIFT_APPS,
          ].includes(transactionDetails.transactionType) &&
            txnStatus !== TRANSACTION.EXECUTION_STATUS.SUCCESSFUL) ||
          transactionDetails.transactionType === TRANSACTION.TRANSACTION_TYPES.MASS_PAYOUT ||
          transactionDetails.transactionType === TRANSACTION.TRANSACTION_TYPES.WALLET_CONNECT ||
          transactionDetails.transactionType === TRANSACTION.TRANSACTION_TYPES.COINSHIFT_APPS
        ) {
          const transactionObjForPostcard = await transactionRepository.findTransactionInfoByTransactionId(transactionId);
          await eventService.publishAppEvent(events.POSTCARD_CLIENT.TRANSACTION_STATUS_CHANGED, {
            transactionObj: transactionObjForPostcard.get({ plain: true }),
          });

          await eventService.publishAppEvent(eventName, {
            account: { id: transactionDetails.accountId, networkId, name: accountInfo.name, accountAddress: accountInfo.accountAddress },
            user: loggedInUser,
            organisation: { id: loggedInUser.organisation.id },
            transaction: transactionDetails,
            notificationType: notifications.NOTIFICATION_TYPES.PUSH,
          });
          await eventService.publishAppEvent(eventName, {
            payload: { transactionHash },
            account: { id: transactionDetails.accountId, networkId, name: accountInfo.name, accountAddress: accountInfo.accountAddress },
            user: loggedInUser,
            organisation: { id: loggedInUser.organisation.id },
            transaction: transactionDetails,
            notificationType: notifications.NOTIFICATION_TYPES.SLACK,
          });
        }
      } catch (error) {
        logger.error(`Error while getting hash from blockchain for transactionId ${transactionId}`, error);
      }

      transactionDetails.account = { accountAddress: accountInfo.accountAddress, networkId: accountInfo.networkId };
      // capture snapshot
      await eventService.publishAppEvent(events.SNAPSHOT.TRANSACTION, {
        transactionId,
        loggedInUserId: cls.getUserContext()?.id,
        walletAddress: cls.getUserContext()?.walletAddress,
        organisationId: loggedInUser.organisation.id,
        accountAddress: accountInfo.accountAddress,
        networkId: accountInfo.networkId,
        owners,
        threshold,
      });
    };

    return {
      captureTransactionAccountAddress,
      captureReceiptByTransactionHash: captureReceiptByTransactionHashHandler,
      captureReceiptByTransactionHashHandler: eventService.subscribeToAppEvent(
        [events.CAPTURE_ACCOUNT_ADDRESS],
        captureReceiptByTransactionHashHandler
      ),
      captureReceiptByTransactionHashHandlerAsync: eventService.subscribeToAppEvent(
        [events.CAPTURE_ACCOUNT_ADDRESS_ASYNC],
        captureReceiptByTransactionHashHandlerAsync
      ),
      captureTransactionHashEventHandler: eventService.subscribeToAppEvent([events.CAPTURE_TRANSACTION_HASH], captureTransactionHash),
      captureTransactionAccountAddressAndInviteUsers,
    };
  }
);
