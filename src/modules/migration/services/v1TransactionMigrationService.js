const { define } = require('src/containerHelper');
const _ = require('lodash');

module.exports = define(
  'v1TransactionMigrationService',
  ({
    logger,
    transactionService,
    transactionRepository,
    transactionOperationService,
    v1TransactionMigrationUtilService,
    v1ApiService,
    transactionDecorator: { transaction },
    v1MigrationRepository,
    constants: {
      TRANSACTION,
      TRANSACTION: { V1_TRANSACTION_TYPES, TRANSACTION_TYPES, EXECUTION_STATUS },
      V1_MIGRATION,
    },
    transactionOperationMetadataRepository,
  }) => {
    const translateV1TransactionModeToV2 = (v1TransactionMode) => {
      switch (v1TransactionMode) {
        case V1_TRANSACTION_TYPES.MASS_PAYOUT:
          return TRANSACTION_TYPES.MASS_PAYOUT;
        case V1_TRANSACTION_TYPES.ADD_OWNER:
          return TRANSACTION_TYPES.ADD_OWNER;
        case V1_TRANSACTION_TYPES.REMOVE_OWNER:
          return TRANSACTION_TYPES.REMOVE_OWNER;
        case V1_TRANSACTION_TYPES.REPLACE_OWNER:
          return TRANSACTION_TYPES.REPLACE_OWNER;
        case V1_TRANSACTION_TYPES.CHANGE_THRESHOLD:
          return TRANSACTION_TYPES.CHANGE_THRESHOLD;
        case V1_TRANSACTION_TYPES.SWAP_TOKENS:
          return TRANSACTION_TYPES.SWAP;
        case V1_TRANSACTION_TYPES.SPENDING_LIMITS:
        default:
          return TRANSACTION_TYPES.UNKNOWN;
      }
    };

    const _createTxnFromV1Txn = async ({ v1Transaction, user, account }) => {
      const { transactionHash, status, transactionMode, createdOn, subTransactionId, executedAt, direction } = v1Transaction;
      const {
        organisation: { id: organisationId },
      } = user;

      const v2Transaction = {
        transactionHash,
        subTransactionId,
        organisationId,
        accountId: account.id,
        origin: TRANSACTION.ORIGIN.COINSHIFT_CORE_V1,
        executionPlatform: TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
        direction,
        executionStatus: status,
        transactionType: translateV1TransactionModeToV2(transactionMode),
        createdAt: new Date(createdOn),
        submittedAt: executedAt,
        executedAt,
      };

      return transactionService.rawTransactionCreation(v2Transaction);
    };

    const _addOperationsNotesLabelsToTransaction = async ({ transactionId, labels, notes, organisationId, user, to, networkId }) => {
      // create notes and labels
      await v1TransactionMigrationUtilService.createTransactionNotesLabels({
        labels,
        transactionId,
        notes,
        organisationId,
        user,
      });

      // form tx Operation data
      const txOperationData = { labels, to, networkId, transactionId, organisationId };
      const txOperations = await v1TransactionMigrationUtilService.formMassPayoutTxOperationData(txOperationData);

      // delete tx operation, create new and attach tx meta info
      await transactionOperationService.bulkCreateTxOperationMetadata(txOperations);
      await transactionService.updateTransactionMetadata(
        {
          origin: TRANSACTION.ORIGIN.COINSHIFT_CORE_V1,
          transactionType: TRANSACTION.TRANSACTION_TYPES.MASS_PAYOUT,
        },
        transactionId
      );
    };

    const _massPayoutTransaction = async ({ v1Transaction, user, networkId, account }) => {
      try {
        const { notes, to, transactionHash, labels, subTransactionId } = v1Transaction;
        const {
          organisation: { id: organisationId },
        } = user;

        const v2Transaction = await transactionRepository.findBy(['id', 'origin'], {
          transactionHash,
          subTransactionId,
          accountId: account.id,
        });

        if (!v2Transaction) {
          await transaction(async () => {
            const newV2Transaction = await _createTxnFromV1Txn({
              v1Transaction,
              user,
              networkId,
              account,
            });
            const transactionId = newV2Transaction.id;

            await _addOperationsNotesLabelsToTransaction({
              transactionId,
              labels,
              notes,
              organisationId,
              user,
              to,
              networkId,
            });
          })();
        } else {
          const { id: transactionId } = v2Transaction;
          if (v2Transaction.origin === TRANSACTION.ORIGIN.ZAPPER) {
            await transaction(async () => {
              await transactionOperationService.deleteByTransactionId(transactionId);
              await _addOperationsNotesLabelsToTransaction({
                transactionId,
                labels,
                notes,
                organisationId,
                user,
                to,
                networkId,
              });
            })();
          } else if (v2Transaction.origin === TRANSACTION.ORIGIN.COINSHIFT_CORE_V1) {
            // transaction operation metadata
            const transactionOperationsMetadata = await transactionOperationMetadataRepository.findAllOperationsBy(transactionId);
            const newOperationMetadata = [];
            for (let transactionOperationMetadata of transactionOperationsMetadata) {
              transactionOperationMetadata = transactionOperationMetadata.get({ plain: true });
              transactionOperationMetadata.organisationId = organisationId;
              transactionOperationMetadata.transactionOperationId = transactionOperationMetadata.transaction_operation_id;
              delete transactionOperationMetadata.transaction_operation;
              delete transactionOperationMetadata.transaction_operation_id;
              newOperationMetadata.push(transactionOperationMetadata);
            }
            await transactionOperationMetadataRepository.bulkCreate(newOperationMetadata);
          } else if (v2Transaction.origin === TRANSACTION.ORIGIN.COINSHIFT_CORE) {
            // create notes and labels
            await v1TransactionMigrationUtilService.createTransactionNotesLabels({ labels, transactionId, notes, organisationId, user });
          }
        }
      } catch (error) {
        logger.error(`Error while syncing Mass Payout transactions`, error);
        throw error;
      }
    };

    const _ownerManagement = async ({ v1Transaction, user, account, networkId }) => {
      try {
        const { notes, to, transactionHash, labels, transactionMode, subTransactionId } = v1Transaction;
        const {
          organisation: { id: organisationId },
        } = user;

        const v2Transaction = await transactionRepository.findBy(['id', 'origin'], {
          transactionHash,
          subTransactionId,
          accountId: account.id,
        });

        if (!v2Transaction) {
          await transaction(async () => {
            const v2TransactionObj = await _createTxnFromV1Txn({
              v1Transaction,
              user,
              account,
              networkId,
            });

            const v2TransactionId = v2TransactionObj.id;

            // form tx Operation data
            const txOperations = v1TransactionMigrationUtilService.ownerManagementTxOperationData({
              labels,
              to,
              networkId,
              transactionId: v2TransactionId,
              organisationId,
              operationName: transactionMode,
            });
            await transactionOperationService.bulkCreateTxOperationMetadata(txOperations);

            // create notes and labels
            await v1TransactionMigrationUtilService.createTransactionNotesLabels({
              labels,
              transactionId: v2TransactionId,
              notes,
              organisationId,
              user,
            });
          })();
        } else {
          const { id: transactionId } = v2Transaction;

          // form transaction operation metadata
          const transactionOperationsMetadata = await transactionOperationMetadataRepository.findAllOperationsBy(transactionId);
          const newOperationMetadata = [];
          for (let transactionOperationMetadata of transactionOperationsMetadata) {
            transactionOperationMetadata = transactionOperationMetadata.get({ plain: true });
            transactionOperationMetadata.organisationId = organisationId;
            transactionOperationMetadata.transactionOperationId = transactionOperationMetadata.transaction_operation_id;
            delete transactionOperationMetadata.transaction_operation;
            delete transactionOperationMetadata.transaction_operation_id;
            newOperationMetadata.push(transactionOperationMetadata);
          }

          await transaction(async () => {
            await v1TransactionMigrationUtilService.createTransactionNotesLabels({ labels, transactionId, notes, organisationId, user });
            await transactionOperationMetadataRepository.bulkCreate(newOperationMetadata);
          })();
        }
      } catch (error) {
        logger.error(`Error while syncing owner operations`, error);
        throw error;
      }
    };

    const _addNotesTags = async ({ v1Transaction, user, networkId, account }) => {
      const { notes, transactionHash, labels, subTransactionId } = v1Transaction;
      const {
        organisation: { id: organisationId },
      } = user;

      const v2TransactionObj = await transactionRepository.findBy(['id'], {
        transactionHash,
        subTransactionId,
        accountId: account.id,
      });

      await transaction(async () => {
        let transactionId;
        if (v2TransactionObj) {
          transactionId = v2TransactionObj.id;
        } else {
          transactionId = (await _createTxnFromV1Txn({ v1Transaction, user, networkId, account })).id;
        }

        // create notes and labels
        await v1TransactionMigrationUtilService.createTransactionNotesLabels({ labels, transactionId, notes, organisationId, user });
      })();
    };

    const strategies = [
      { name: 'MASS_PAYOUT', strategy: _massPayoutTransaction },
      { name: 'ADD_OWNER', strategy: _ownerManagement },
      { name: 'REMOVE_OWNER', strategy: _ownerManagement },
      { name: 'REPLACE_OWNER', strategy: _ownerManagement },
      { name: 'CHANGE_THRESHOLD', strategy: _ownerManagement },
    ];
    const _actionStrategy = (strategyName) => strategies.find((strategy) => strategy.name === strategyName);

    const INVALID_TRANSACTION_HASH_VALUES = [null, undefined, ''];
    const INVALID_NONCE_VALUES = [null, undefined];

    /**
     * please refer: https://www.notion.so/coinshift/V1-V2-Migration-Logic-aa1105122e8a4958bff8e05814611708 for more details
     */
    const _reconcileV1AndGnosisTransactions = ({ v1Transactions, gnosisApiTransactions }) => {
      const transactionHashBatchStatus = {};
      Object.entries(_.groupBy(gnosisApiTransactions, 'transactionHash')).forEach(([transactionHash, transactions]) => {
        transactionHashBatchStatus[transactionHash] = transactions.length > 1;
      });

      const result = [];

      for (const v1Transaction of v1Transactions) {
        const { nonce, transactionHash } = v1Transaction;
        // if both nonce and transaction hash are not present, skip them
        if (INVALID_TRANSACTION_HASH_VALUES.includes(transactionHash) && INVALID_NONCE_VALUES.includes(nonce)) {
          continue;
        } else if (!INVALID_TRANSACTION_HASH_VALUES.includes(transactionHash) && !INVALID_NONCE_VALUES.includes(nonce)) {
          const gnosisTransaction = gnosisApiTransactions.find(
            ({ txHash, transactionHash: _transactionHash, nonce: _nonce }) =>
              txHash === transactionHash || (_transactionHash === transactionHash && _nonce === nonce)
          );

          if (!gnosisTransaction) {
            continue;
          }

          const isOutboundTransaction = !gnosisTransaction.txHash;
          v1Transaction.direction = isOutboundTransaction ? TRANSACTION.DIRECTION.OUTGOING : TRANSACTION.DIRECTION.INCOMING;
          // eslint-disable-next-line no-nested-ternary
          v1Transaction.status = isOutboundTransaction
            ? gnosisTransaction.isSuccessful
              ? EXECUTION_STATUS.SUCCESSFUL
              : EXECUTION_STATUS.FAILED
            : EXECUTION_STATUS.SUCCESSFUL;
          v1Transaction.executedAt = gnosisTransaction.executionDate ? new Date(gnosisTransaction.executionDate) : undefined;
          v1Transaction.subTransactionId = 0;

          const isBatchTransaction = transactionHashBatchStatus[transactionHash] ?? false;
          if (isBatchTransaction) {
            v1Transaction.subTransactionId = _.findIndex(
              _.reverse(
                _.sort(
                  gnosisApiTransactions.filter(({ transactionHash: _transactionHash }) => _transactionHash === transactionHash),
                  'nonce'
                )
              ),
              (txn) => txn.nonce === nonce
            );
          }

          result.push(v1Transaction);
        } else if (!INVALID_TRANSACTION_HASH_VALUES.includes(transactionHash) && INVALID_NONCE_VALUES.includes(nonce)) {
          const gnosisTransaction = gnosisApiTransactions.find(
            ({ txHash, transactionHash: _transactionHash }) => txHash === transactionHash || _transactionHash === transactionHash
          );

          if (!gnosisTransaction) {
            continue;
          }

          const isOutboundTransaction = !gnosisTransaction.txHash;

          v1Transaction.direction = isOutboundTransaction ? TRANSACTION.DIRECTION.OUTGOING : TRANSACTION.DIRECTION.INCOMING;
          v1Transaction.nonce = gnosisTransaction.nonce;
          // eslint-disable-next-line no-nested-ternary
          v1Transaction.status = isOutboundTransaction
            ? gnosisTransaction.isSuccessful
              ? EXECUTION_STATUS.SUCCESSFUL
              : EXECUTION_STATUS.FAILED
            : EXECUTION_STATUS.SUCCESSFUL;
          v1Transaction.executedAt = gnosisTransaction.executionDate ? new Date(gnosisTransaction.executionDate) : undefined;
          v1Transaction.subTransactionId = 0;

          result.push(v1Transaction);
        } else if (INVALID_TRANSACTION_HASH_VALUES.includes(transactionHash) && !INVALID_NONCE_VALUES.includes(nonce)) {
          const gnosisTransaction = gnosisApiTransactions.find(({ nonce: _nonce }) => _nonce === nonce);

          if (!gnosisTransaction) {
            continue;
          }

          const isOutboundTransaction = !gnosisTransaction.txHash;

          v1Transaction.direction = isOutboundTransaction ? TRANSACTION.DIRECTION.OUTGOING : TRANSACTION.DIRECTION.INCOMING;
          v1Transaction.transactionHash = gnosisTransaction.transactionHash;
          // eslint-disable-next-line no-nested-ternary
          v1Transaction.status = isOutboundTransaction
            ? gnosisTransaction.isSuccessful
              ? EXECUTION_STATUS.SUCCESSFUL
              : EXECUTION_STATUS.FAILED
            : EXECUTION_STATUS.SUCCESSFUL;
          v1Transaction.executedAt = gnosisTransaction.executionDate ? new Date(gnosisTransaction.executionDate) : undefined;
          v1Transaction.subTransactionId = 0;

          const isBatchTransaction = transactionHashBatchStatus[transactionHash] ?? false;
          if (isBatchTransaction) {
            v1Transaction.subTransactionId = _.findIndex(
              _.reverse(
                _.sort(
                  gnosisApiTransactions.filter(({ transactionHash: _transactionHash }) => _transactionHash === transactionHash),
                  'nonce'
                )
              ),
              (txn) => txn.nonce === nonce
            );
          }
        }
      }

      return result;
    };

    const syncTransactionAsync = async ({ account, networkId, user, migrationId, encryptionKey, ignoreStartStatus }) => {
      const { accountAddress } = account;

      const { transactions: v1Transactions, gnosisApiTransactions } = await v1ApiService.getV1Transactions({
        accountAddress,
        networkId,
        encryptionKey,
      });
      const reconciledV1Transactions = _reconcileV1AndGnosisTransactions({ v1Transactions, gnosisApiTransactions });

      let failedTransactions = 0;

      if (!ignoreStartStatus) {
        await v1MigrationRepository.updateByWithHook(
          {
            transactionMigration: V1_MIGRATION.STATUS.STARTED,
          },
          {
            id: migrationId,
          }
        );
      }

      for (const v1Transaction of reconciledV1Transactions) {
        try {
          const { transactionMode } = v1Transaction;
          const strategyService = _actionStrategy(transactionMode);
          if (strategyService) {
            await strategyService.strategy({ v1Transaction, user, account, networkId });
          } else {
            // add only gnosis labels and notes because of api doesnt return transaction mode
            await _addNotesTags({ v1Transaction, user, account, networkId });
          }
        } catch (error) {
          failedTransactions++;
        }
      }
      if (failedTransactions === 0) {
        logger.info(`Transaction Migration successful for ${accountAddress}`);
        await v1MigrationRepository.updateByWithHook({ transactionMigration: V1_MIGRATION.STATUS.COMPLETED }, { id: migrationId });
      } else {
        await v1MigrationRepository.updateByWithHook({ transactionMigration: V1_MIGRATION.STATUS.FAILED }, { id: migrationId });
      }
    };

    const syncTransaction = ({ account, networkId, user, migrationId, encryptionKey, ignoreStartStatus }) => {
      setImmediate(() => {
        syncTransactionAsync({ account, networkId, user, migrationId, encryptionKey, ignoreStartStatus });
      });
    };

    return {
      syncTransaction,
    };
  }
);
