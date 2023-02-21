const { define } = require('src/containerHelper');
// const abiDecoder = require('abi-decoder');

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

    /**
     * Syncs internal transaction with the data from gnosis API.
     * @param transactionId - transaction id of the transaction
     * @returns {Promise<void>} - returns nothing
     */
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

    const syncTransactionWithOnChainData = async ({ accountAddress, networkId, transactionId, metadata, createdAt }) => {
      try {
        await gnosisOnchainSyncService.syncAccountPastTransactions({
          data: [
            {
              accountAddress,
              networkId,
              transactionId,
              metadata,
              createdAt,
            },
          ],
        });
      } catch (error) {
        logger.error(error);
      }

      // abiDecoder.addABI(gnosisSafeAbi);
      //
      // const pendingTransactions = [transactionDetails];
      // const pastTransactions = [transactionDetails];
      //
      // const minNonce = transactionDetails.metadata.input[TRANSACTION.USER_ACTION_STATUS.APPROVE].nonce;
      // const maxNonce = transactionDetails.metadata.input[TRANSACTION.USER_ACTION_STATUS.APPROVE].nonce;
      //
      // const nonceBlockchainTransactions = await gnosisService.getTransactionsAtNonceRange({
      //   web3RpcInstance,
      //   gnosisContract,
      //   networkId,
      //   safeAddress: transactionDetails.account.accountAddress,
      //   minNonce,
      //   maxNonce,
      // });
      //
      // const validatedNonceBlockchainTransactions = [];
      // let blockchainTransactions = Object.values(nonceBlockchainTransactions).flat(2);
      //
      // blockchainTransactions = (
      //   await Promise.all(
      //     blockchainTransactions
      //       .map((transaction) => {
      //         transaction.decodedData = abiDecoder.decodeMethod(transaction.input);
      //         return transaction;
      //       })
      //       .filter((transaction) => transaction.decodedData.name === 'execTransaction')
      //       .map(async (transaction) => {
      //         const [
      //           { value: to },
      //           { value },
      //           { value: data },
      //           { value: operation },
      //           { value: safeTxGas },
      //           { value: baseGas },
      //           { value: gasPrice },
      //           { value: gasToken },
      //           { value: refundReceiver },
      //           { value: signatures },
      //         ] = transaction.decodedData.params;
      //
      //         const { nonce } = transaction;
      //
      //         transaction.decodedData = {
      //           to,
      //           value,
      //           data: data || '0x',
      //           operation,
      //           safeTxGas,
      //           baseGas,
      //           gasPrice,
      //           gasToken,
      //           refundReceiver,
      //           nonce,
      //         };
      //
      //         const contractTransactionHash = await gnosisContract.methods
      //           .getTransactionHash(to, value, data || '0x', operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver, nonce)
      //           .call();
      //
      //         transaction.contractTransactionHash = contractTransactionHash;
      //
      //         transaction.signatures = signatures
      //           .slice(2)
      //           .match(/.{1,130}/g)
      //           .map((signature) => ({
      //             signingAddress: web3.web3.eth.accounts.recover(contractTransactionHash, `0x${signature}`),
      //             signature,
      //           }));
      //
      //         if (validatedNonceBlockchainTransactions[nonce]) {
      //           validatedNonceBlockchainTransactions[nonce].push(transaction);
      //         } else {
      //           validatedNonceBlockchainTransactions[nonce] = [transaction];
      //         }
      //
      //         return transaction;
      //       })
      //   )
      // ).filter((transaction) => transaction !== null);
      //
      // for (const t of blockchainTransactions) {
      //   const { contractTransactionHash } = t;
      //
      //   let transactionFound = false;
      //   let transactionId;
      //   let transactionStatus;
      //
      //   const successfulTransaction = pastTransactions.find(
      //     ({
      //       metadata: {
      //         input: {
      //           [TRANSACTION.USER_ACTION_STATUS.APPROVE]: { contractTransactionHash: _contractTransactionHash },
      //         },
      //       },
      //     }) => contractTransactionHash === _contractTransactionHash
      //   );
      //   if (successfulTransaction) {
      //     transactionFound = true;
      //     transactionId = successfulTransaction.id;
      //     transactionStatus = TRANSACTION.EXECUTION_STATUS.SUCCESSFUL;
      //   }
      //
      //   const failedTransaction = pastTransactions.find(
      //     ({
      //       metadata: {
      //         input: {
      //           [TRANSACTION.USER_ACTION_STATUS.REJECT]: { contractTransactionHash: _contractTransactionHash },
      //         },
      //       },
      //     }) => contractTransactionHash === _contractTransactionHash
      //   );
      //   if (failedTransaction) {
      //     transactionFound = true;
      //     transactionId = failedTransaction.id;
      //     transactionStatus = TRANSACTION.EXECUTION_STATUS.REJECTED;
      //   }
      //   if (transactionFound) {
      //     logger.info(`Updating transaction ${transactionId} to ${transactionStatus} with hash ${t.hash}`);
      //     await transactionRepository.update(
      //       { executionStatus: transactionStatus, executedAt: new Date(t.timestamp * 1000), transactionHash: t.hash },
      //       transactionId
      //     );
      //   }
      // }
      //
      // await Promise.all(
      //   pendingTransactions.map((transaction) => {
      //     if (validatedNonceBlockchainTransactions[transaction.metadata.input[TRANSACTION.USER_ACTION_STATUS.APPROVE].nonce]) {
      //       return transactionRepository.update({ status: TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE }, transaction.id);
      //     }
      //     return Promise.resolve();
      //   })
      // );
    };

    /**
     * Syncs internal transaction with the external sources.
     * @param transactionId - transaction id of the transaction
     * @returns {Promise<void>} - returns nothing
     */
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
            accountAddress: transactionDetails.account.accountAddress,
            transactionId,
            networkId: transactionDetails.account.networkId,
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
