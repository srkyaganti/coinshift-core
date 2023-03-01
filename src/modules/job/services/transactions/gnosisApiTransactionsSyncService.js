const { difference } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define(
  'gnosisApiTransactionsSyncService',
  ({
    logger,
    lock,
    gnosisApiTransactionsService,
    sequelize: { sequelize },
    constants: { TRANSACTION, events },
    web3,
    config: { networks },
    gnosisAssets,
    eventService,
    transactionUserService,
    userService,
  }) => {
    const getKey = async ({
      details: { to, value, data, operation, gasToken, safeTxGas, baseGas, gasPrice, refundReceiver, nonce, contractTransactionHash },
      gnosisContract,
    }) => {
      if (contractTransactionHash) {
        return contractTransactionHash;
      }
      return gnosisContract.methods
        .getTransactionHash(to, value, data, operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver, nonce)
        .call();
    };

    const _getAccounts = async () =>
      sequelize.query(
        `SELECT id, account_address as accountAddress, network_id as networkId FROM account WHERE is_active = 1 AND account.account_address IS NOT NULL;`,
        {
          type: sequelize.QueryTypes.SELECT,
        }
      );

    const _getUsers = (walletAddresses) =>
      sequelize.query(`SELECT id as userId, wallet_address as walletAddress FROM user WHERE wallet_address in ('${walletAddresses.join("', '")}');`, {
        type: sequelize.QueryTypes.SELECT,
      });

    const _getPendingTransactions = (accountId) =>
      sequelize.query(
        `SELECT id, metadata FROM transaction WHERE account_id = '${accountId}' AND execution_status in ('${TRANSACTION.EXECUTION_STATUS.CREATED}', '${TRANSACTION.EXECUTION_STATUS.SUBMITTED}', '${TRANSACTION.EXECUTION_STATUS.FAILED}');`,
        { type: sequelize.QueryTypes.SELECT }
      );

    const syncAccountTransactions = async ({ data: eventData }) => {
      const { id, accountAddress, networkId } = eventData;
      try {
        const web3RpcInstance = web3.getRpcWeb3Instance(networks[networkId]?.networkRpcUrl);
        const gnosisContract = new web3RpcInstance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, accountAddress);

        const blockChainNonce = await gnosisContract.methods.nonce().call();

        const ownersAddresses = await gnosisContract.methods.getOwners().call();
        const users = await _getUsers(ownersAddresses);
        const coinshiftOwnerAddresses = users.map(({ walletAddress }) => walletAddress);
        const newUserWalletAddresses = difference(ownersAddresses, coinshiftOwnerAddresses);
        let newUserSequelizeRes;
        if (newUserWalletAddresses.length > 0) {
          const newUsers = newUserWalletAddresses.map((newUserWalletAddress) => ({
            walletAddress: newUserWalletAddress,
            name: '',
            user_additional_info: { isVerified: 0 },
          }));
          newUserSequelizeRes = await userService.bulkCreateUsers(newUsers);
        }
        const ownerAddressUserIdMapping = Object.fromEntries(users.map(({ userId, walletAddress }) => [walletAddress, userId]));
        if (newUserSequelizeRes) {
          newUserSequelizeRes.forEach((newUser) => {
            ownerAddressUserIdMapping.set(newUser.walletAddress, newUser.id);
          });
        }
        const internalTransactions = await _getPendingTransactions(id);
        const transactionIds = internalTransactions.map((internalTransaction) => internalTransaction.id);
        const userActions = await transactionUserService.getUserActionsForTransactionId(transactionIds);

        const gnosisTransactions = await gnosisApiTransactionsService.getMultiSigTransactions({
          networkId,
          safeAddress: accountAddress,
          filters: { nonce__gte: blockChainNonce, trusted: true, has_confirmations: true, limit: 1000 },
        });

        for (const internalTransaction of internalTransactions) {
          internalTransaction.key = await getKey({
            details: internalTransaction?.metadata?.input?.[TRANSACTION.USER_ACTION_STATUS.APPROVE],
            gnosisContract,
          });
          internalTransaction.transaction_user_actions = userActions
            .filter((userAction) => userAction.transactionId === internalTransaction.id)
            .map((userAction) => userAction.get({ plain: true }));
        }

        const keyInternalTransactionMap = Object.fromEntries(internalTransactions.map((transaction) => [transaction.key, transaction]));

        const gnosisRejectTransactions = gnosisTransactions.filter(({ value, data }) => value === '0' && data === null);
        const nonceGnosisRejectTransactionMap = Object.fromEntries(gnosisRejectTransactions.map((transaction) => [transaction.nonce, transaction]));

        const gnosisNonRejectTransactions = gnosisTransactions.filter(({ value, data }) => value !== '0' || data !== null);
        const safeTransactionMap = Object.fromEntries(gnosisNonRejectTransactions.filter(({ safeTxHash }) => [safeTxHash, false]));
        const gnosisUniqueNonRejectTransactions = [];
        for (const gnosisNonRejectTransaction of gnosisNonRejectTransactions) {
          if (!safeTransactionMap[gnosisNonRejectTransaction.safeTxHash]) {
            safeTransactionMap[gnosisNonRejectTransaction.safeTxHash] = true;
            gnosisUniqueNonRejectTransactions.push(gnosisNonRejectTransaction);
          }
        }

        const promises = gnosisUniqueNonRejectTransactions.map((transaction) => {
          const { safeTxHash } = transaction;
          const internalTransaction = keyInternalTransactionMap[safeTxHash];

          const rejectedTransaction = nonceGnosisRejectTransactionMap[transaction.nonce];
          if (!internalTransaction) {
            return gnosisApiTransactionsService.addMultiSigTransactionToDb({
              accountId: id,
              accountAddress,
              networkId,
              gnosisMultiSigTransaction: transaction,
              rejectedTransaction,
              ownerAddressUserIdMapping,
            });
          }

          return gnosisApiTransactionsService.updateMultiSigTransactionInDb({
            internalTransaction,
            gnosisMultiSigTransaction: transaction,
            rejectedTransaction,
          });
        });

        await Promise.all(promises);
        logger.info(`Gnosis transactions are synced successfully`);
      } catch (error) {
        logger.error(
          `gnosisApiTransactionsSyncService::syncTransactions failed for accountId: ${id}, accountAddress: ${accountAddress}, networkId: ${networkId}`,
          error
        );
      }
    };

    const syncTransactions = async () => {
      const accounts = await _getAccounts();
      for (const { id, accountAddress, networkId } of accounts) {
        try {
          const redisLock = await lock.constructRedisLock();
          await lock.lockResource(redisLock, `${accountAddress}_${networkId}_GNOSIS_TRANSACTION_SYNC`, 1000 * 60 * 2);
          await eventService.publishAppEvent([events.GNOSIS_MIGRATION.QUEUED_TRANSACTION], { id, accountAddress, networkId });
          // eslint-disable-next-line no-empty
        } catch (e) {}
      }
    };

    return {
      syncTransactions,
      syncAccountTransactionsEventHandler: eventService.subscribeToAppEvent([events.GNOSIS_MIGRATION.QUEUED_TRANSACTION], syncAccountTransactions),
    };
  }
);
