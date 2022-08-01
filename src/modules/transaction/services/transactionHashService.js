const { define } = require('src/containerHelper');

module.exports = define(
  'transactionHashService',
  ({
    CustomError,
    constants: { RUNTIME_ERROR, events, TRANSACTION, notifications, NOTIFICATION_LIST },
    transactionDecorator: { transaction },
    logger,
    web3Listener,
    config,
    web3,
    eventService,
    accountService,
    transactionEntityActionLogService,
    transactionRepository,
    transactionOperationService,
    transactionHashLogService,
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
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Sorry, you cant play with our apis');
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
      const { entityType, entityId, transactionHash, metadata, startBlockNumber, walletAddress, organisationId } = data;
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
      const transactionMined = await web3Listener.getTransactionReceipt({
        networkId: accountInfo.networkId,
        transactionHash,
        web3RpcInstance,
        startBlockNumber,
        executorAddress: walletAddress,
        metadata: metadata.metadata.input,
      });
      const { transactionReceipt: response } = transactionMined;
      // const response = await web3Listener.getTransactionReceiptMined({ transactionHash, web3RpcInstance, timeout: 20000 });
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
          logger.info(`events.NOTIFICATION.SAFE.CREATE_SAFE ownerResult  -- ${ownerResult}`);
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

    const captureTransactionHash = async ({ data }) => {
      logger.info(`Fetching transaction status from blockchain for transaction id ${data.transactionId} started`);
      const jobLock = await lock.constructRedisLock();
      const { transactionId, transactionHash, networkId, startBlockNumber, walletAddress, loggedInUser, action, owners, threshold } = data;
      let transactionDetails = await transactionRepository.findBy(
        [
          'id',
          'organisationId',
          'accountId',
          'executionStatus',
          'metadata',
          'signingData',
          'metadata',
          'transactionHash',
          'transactionType',
          'executedAt',
          'origin',
        ],
        { id: transactionId }
      );
      if (!transactionDetails) {
        logger.error(`Transaction not exist for given ${transactionId}`);
        return;
      }
      await lock.lockResource(jobLock, transactionHash, 300000); // 5 minutes locking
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
      if (transactionDetails.executionStatus === TRANSACTION.EXECUTION_STATUS.SUBMITTED) {
        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        try {
          const metadata =
            action === TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE
              ? transactionDetails.metadata.input[TRANSACTION.USER_ACTION_STATUS.APPROVE]
              : transactionDetails.metadata.input[TRANSACTION.USER_ACTION_STATUS.REJECT];
          const transactionObj = await web3Listener.getTransactionReceipt({
            networkId,
            transactionHash,
            web3RpcInstance,
            startBlockNumber,
            executorAddress: walletAddress,
            safeAddress: accountInfo.accountAddress,
            metadata,
          });
          // const transactionReceipt = await web3Listener.getTransactionReceiptMined({ transactionHash, web3RpcInstance, timeout: 20000 });
          logger.info(`transaction hash response for transactionId :: ${transactionId} is ${JSON.stringify(transactionObj)}`);
          const {
            transactionReceipt: { blockNumber, transactionHash: transactionReceiptTransactionHash, status: transactionReceiptStatus },
            transactionStatus,
            endBlockNumber,
          } = transactionObj;
          if (transaction) {
            const transactionFeesNumber = await transactionUtilService.calculateTransactionFee(networkId, transactionHash);
            transactionDetails.metadata.endBlockNumber = endBlockNumber;
            let coinshiftCoreStatus = TRANSACTION.EXECUTION_STATUS.FAILED;
            let eventName = NOTIFICATION_LIST.TRANSACTION_FAILED;
            if (transactionReceiptStatus && action === TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE) {
              coinshiftCoreStatus = TRANSACTION.EXECUTION_STATUS.REJECTED;
              eventName = NOTIFICATION_LIST.TRANSACTION_CONFIRMED;
            } else if (transactionReceiptStatus && action === TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE) {
              coinshiftCoreStatus = TRANSACTION.EXECUTION_STATUS.SUCCESSFUL;
              eventName = NOTIFICATION_LIST.TRANSACTION_CONFIRMED;
            }
            const blockData = await web3RpcInstance.eth.getBlock(blockNumber);
            const updateTransactionData = {
              executionStatus: coinshiftCoreStatus,
              transactionHash: transactionReceiptTransactionHash,
              transactionFee: transactionFeesNumber,
              metadata: transactionDetails.metadata,
              executedBy: loggedInUser.id,
              executedAt: new Date(blockData.timestamp * 1000),
            };
            await transaction(async () => {
              await transactionRepository.update(updateTransactionData, transactionId);
              await transactionHashLogService.createOrUpdate({
                transactionStatus: 'SUBMITTED',
                transactionId,
                transactionHash,
              });
              await transactionHashLogService.createOrUpdate({
                transactionStatus,
                transactionId,
                transactionHash: transactionReceiptTransactionHash,
              });
            })();
            // TODO: sync owner management operations, put condition here for owner management
            if (coinshiftCoreStatus === TRANSACTION.EXECUTION_STATUS.SUCCESSFUL) {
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
              ].includes(transactionDetails.transactionType) &&
                coinshiftCoreStatus !== TRANSACTION.EXECUTION_STATUS.SUCCESSFUL) ||
              transactionDetails.transactionType === TRANSACTION.TRANSACTION_TYPES.MASS_PAYOUT
            ) {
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
          }
        } catch (error) {
          logger.error(`Error while getting hash from blockchain for transactionId ${transactionId}`, error);
          const updateTransactionData = { executionStatus: TRANSACTION.EXECUTION_STATUS.FAILED, transactionHash };
          await transactionRepository.update(updateTransactionData, transactionId);
          if (
            [
              TRANSACTION.TRANSACTION_TYPES.ADD_OWNER,
              TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER,
              TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER,
              TRANSACTION.TRANSACTION_TYPES.CHANGE_THRESHOLD,
              TRANSACTION.TRANSACTION_TYPES.MASS_PAYOUT,
              TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT,
            ].includes(transactionDetails.transactionType)
          ) {
            // transaction reject execute
            await eventService.publishAppEvent(NOTIFICATION_LIST.TRANSACTION_FAILED, {
              account: { id: transactionDetails.accountId, networkId, name: accountInfo.name, accountAddress: accountInfo.accountAddress },
              user: loggedInUser,
              organisation: { id: loggedInUser.organisation.id },
              transaction: transactionDetails,
              notificationType: notifications.NOTIFICATION_TYPES.PUSH,
            });
            await eventService.publishAppEvent(NOTIFICATION_LIST.TRANSACTION_FAILED, {
              payload: { transactionHash },
              account: { id: transactionDetails.accountId, networkId, name: accountInfo.name, accountAddress: accountInfo.accountAddress },
              user: loggedInUser,
              organisation: { id: loggedInUser.organisation.id },
              transaction: transactionDetails,
              notificationType: notifications.NOTIFICATION_TYPES.SLACK,
            });
          }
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
      } else {
        logger.error(`Transaction is marked as ${transactionDetails.executionStatus}`);
      }
    };

    return {
      captureTransactionAccountAddress,
      captureReceiptByTransactionHash: captureReceiptByTransactionHashHandler,
      captureReceiptByTransactionHashHandler: eventService.subscribeToAppEvent(
        [events.CAPTURE_ACCOUNT_ADDRESS],
        captureReceiptByTransactionHashHandler
      ),
      captureTransactionHashEventHandler: eventService.subscribeToAppEvent([events.CAPTURE_TRANSACTION_HASH], captureTransactionHash),
    };
  }
);
