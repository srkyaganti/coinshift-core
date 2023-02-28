const { define } = require('src/containerHelper');

module.exports = define(
  'transactionSyncService',
  ({
    constants: { TRANSACTION },
    transactionRepository,
    transactionUserService,
    gnosisApiTransactionsService,
    userService,
    sequelize: { sequelize },
    logger,
    web3,
    gnosisAssets: {
      latest: {
        gnosisSafe: { abi: gnosisSafeAbi },
      },
    },
    // gnosisService,
    gnosisOnchainSyncService,
    config,
  }) => {
    const syncTransactionDetails = async ({ metadata, userActions, transactionId, action, executionStatus, networkId }) => {
      const { success, transaction } = await gnosisApiTransactionsService.getTransaction({ ...metadata, networkId });

      if (!success) {
        return;
      }

      const confirmations = transaction?.confirmations ?? [];

      if (confirmations.length === 0) {
        return;
      }

      const signerAddresses = confirmations.map(({ owner }) => owner);
      const users = await userService.findUserByWalletAddresses(signerAddresses);
      const userIds = users.map(({ id }) => id);

      const overWritableUserIds = userActions
        .filter(({ userId }) => userIds.includes(userId))
        .filter(({ userId, signature }) => signature !== confirmations.find((e) => e.owner === userId).signature)
        .map(({ userId }) => userId);

      const newUserIds = userActions.filter(({ userId }) => !userIds.includes(userId)).map(({ userId }) => userId);

      const newUserAction = confirmations
        .filter(({ owner }) => newUserIds.includes(owner))
        .map(({ owner, signature }) =>
          transactionUserService.createTransactionUser({
            transactionId,
            userId: users.find(({ walletAddress }) => walletAddress === owner)?.id,
            signingAddress: owner,
            signature,
            action,
          })
        );

      const overWritableUserAction = overWritableUserIds
        .filter((userId) => {
          const userAction = userActions.find(({ userId: userActionUserId }) => userActionUserId === userId);
          const userAddress = users.find(({ id }) => id === userId)?.walletAddress;
          return userAction?.signature !== confirmations.find((e) => e.owner === userAddress).signature;
        })
        .map((userId) => {
          const userAction = userActions.find(({ userId: userActionUserId }) => userActionUserId === userId);
          const confirmation = confirmations.find((e) => e.owner === userAction.signingAddress);

          if (confirmation && new Date(userAction.updatedAt).getTime() < new Date(confirmation.submissionDate).getTime()) {
            userAction.signature = confirmation.signature;
            userAction.action = action;
            return transactionUserService.updateTransactionUser(userAction, userId, transactionId);
          }

          return Promise.resolve();
        });

      await Promise.all([...newUserAction, ...overWritableUserAction]);

      if (executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED && transaction.isExecuted) {
        await sequelize.query(
          `UPDATE transaction SET execution_status = '${
            !!transaction.isSuccessful ? TRANSACTION.EXECUTION_STATUS.SUCCESSFUL : TRANSACTION.EXECUTION_STATUS.FAILED
          }', transaction_hash = '${transaction.transactionHash}' WHERE transaction_id = '${transactionId}';`
        );
      }
    };

    const UNPROCESSABLE_STATUSES = new Set([
      TRANSACTION.EXECUTION_STATUS.PROPOSAL,
      TRANSACTION.EXECUTION_STATUS.DISCARD,
      TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
      TRANSACTION.EXECUTION_STATUS.REJECTED,
      TRANSACTION.EXECUTION_STATUS.FAILED,
      TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
    ]);

    const syncTransactionWithGnosisOffChain = async ({ transactionDetails }) => {
      const {
        metadata: transactionMetadata,
        executionStatus,
        transaction_user_actions: userActions,
        account: { networkId },
      } = transactionDetails;
      await syncTransactionDetails({
        metadata: transactionMetadata.input[TRANSACTION.USER_ACTION_STATUS.APPROVE],
        userActions,
        transactionId: transactionDetails.id,
        action: TRANSACTION.USER_ACTION_STATUS.APPROVE,
        executionStatus,
        networkId,
      });

      await syncTransactionDetails({
        metadata: transactionMetadata.input[TRANSACTION.USER_ACTION_STATUS.REJECT],
        userActions,
        transactionId: transactionDetails.id,
        action: TRANSACTION.USER_ACTION_STATUS.REJECT,
        executionStatus,
        networkId,
      });
    };

    const syncTransactionWithOnChainData = async ({ networkId, accountAddress, transactionId, accountId, metadata, createdAt }) => {
      try {
        await gnosisOnchainSyncService.syncRequiredPastTransactions({
          transactions: [
            {
              networkId,
              accountAddress,
              transactionId,
              accountId,
              metadata,
              createdAt,
            },
          ],
        });
      } catch (error) {
        logger.error(error);
      }
    };

    const syncTransaction = async ({ transactionId }) => {
      try {
        const transaction = await transactionRepository.findTransactionInfoByTransactionId(transactionId);

        if (!transaction) {
          return;
        }

        const transactionDetails = transaction.get({ plain: true });
        if (UNPROCESSABLE_STATUSES.has(transactionDetails.executionStatus)) {
          return;
        }

        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[transactionDetails.account.networkId].networkRpcUrl);
        const gnosisContract = new web3RpcInstance.eth.Contract(gnosisSafeAbi, transactionDetails.account.accountAddress);
        const blockChainNonce = await gnosisContract.methods.nonce().call();

        const { nonce } = transactionDetails.metadata.input[TRANSACTION.USER_ACTION_STATUS.APPROVE];

        if (nonce < blockChainNonce) {
          await syncTransactionWithOnChainData({
            networkId: transactionDetails.account.networkId,
            accountAddress: transactionDetails.account.accountAddress,
            transactionId,
            accountId: transactionDetails.account.id,
            metadata: transactionDetails.metadata,
            createdAt: transactionDetails.createdAt,
          });
        } else {
          await syncTransactionWithGnosisOffChain({
            transactionDetails,
            networkId: transactionDetails.account.networkId,
            safeAddress: transactionDetails.account.accountAddress,
            transactionId,
          });
        }
      } catch (error) {
        logger.error(`Error while syncing transaction ${transactionId}`, error);
      }
    };

    return {
      syncTransaction,
    };
  }
);
