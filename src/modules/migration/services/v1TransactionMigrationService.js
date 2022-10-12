const { define } = require('src/containerHelper');
const { find, propEq } = require('ramda');

module.exports = define(
  'v1TransactionMigrationService',
  ({
    logger,
    config,
    transactionService,
    transactionOperationService,
    v1TransactionMigrationUtilService,
    transactionUtilService,
    web3,
    v1ApiService,
    transactionDecorator: { transaction },
    eventService,
    v1MigrationRepository,
    constants: { TRANSACTION, events, V1_MIGRATION },
    transactionOperationMetadataRepository,
  }) => {
    const _massPayoutTransaction = async ({ v1Transaction, user, networkId }) => {
      try {
        const { notes, to, transactionHash, labels } = v1Transaction;
        const {
          organisation: { id: organisationId },
        } = user;
        let v2Transaction =
          !!transactionHash &&
          (await transactionService.findTransactionByTransactionHashNetworkIdOrigin({
            transactionHash,
            networkId,
            origin: TRANSACTION.ORIGIN.ZAPPER,
          }));
        if (v2Transaction) {
          const { id: transactionId } = v2Transaction;
          v2Transaction = v2Transaction.get({ plain: true });
          const isOperationMetadataExist = v2Transaction.transaction_operations?.[0]?.transaction_operation_metadata?.length > 0;
          // create notes and labels
          await v1TransactionMigrationUtilService.createTransactionNotesLabels({ labels, transactionId, notes, organisationId, user });
          // form tx Operation data
          const txOperationData = { labels, to, networkId, transactionId, organisationId };
          const txOperations = await v1TransactionMigrationUtilService.formMassPayoutTxOperationData(txOperationData);
          // delete tx operation, create new and attach tx meta info
          await transaction(async () => {
            // TODO: handle delete operation if rerun the same service again,
            // i.e check if operation metadata exist, if exist then form txOperations of new ones ignore existing ones.
            !isOperationMetadataExist && (await transactionOperationService.deleteByTransactionId(transactionId));
            await transactionOperationService.bulkCreateTxOperationMetadata(txOperations);
            await transactionService.updateTransactionMetadata(
              { origin: TRANSACTION.ORIGIN.COINSHIFT_CORE_V1, transactionType: TRANSACTION.TRANSACTION_TYPES.MASS_PAYOUT },
              transactionId
            );
          })();
        } else {
          v2Transaction = await transactionService.findTransactionByTransactionHashNetworkIdOrigin({
            transactionHash,
            networkId,
            origin: TRANSACTION.ORIGIN.COINSHIFT_CORE_V1,
          });
          if (!v2Transaction) {
            logger.warn(`Transaction Hash ${transactionHash} not exist ot it is not yet synced from zapper`);
          } else {
            const { id: transactionId } = v2Transaction;
            // create notes and labels
            await v1TransactionMigrationUtilService.createTransactionNotesLabels({ labels, transactionId, notes, organisationId, user });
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
          }
        }
      } catch (error) {
        logger.error(`Error while syncing Mass Payout transactions`, error);
        throw error;
      }
    };

    const _ownerManagement = async ({ v1Transaction, user, account, networkId }) => {
      try {
        const { notes, to, transactionHash, labels, status, transactionMode, createdOn } = v1Transaction;
        const {
          organisation: { id: organisationId },
          id: loggedInUserId,
        } = user;
        let v2TransactionId;
        const v2TransactionObj = await transactionService.findTransactionByTransactionHashNetworkId({ transactionHash, networkId });
        if (!v2TransactionObj) {
          const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
          const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
          const { blockNumber } = transactionReceipt;
          const block = await web3RpcInstance.eth.getBlock(blockNumber);
          const transactionFee = await transactionUtilService.calculateTransactionFee(networkId, transactionHash);
          const executionTime = new Date(block.timestamp * 1000);
          const v2Transaction = {
            transactionHash,
            organisationId,
            accountId: account.id,
            origin: TRANSACTION.ORIGIN.COINSHIFT_CORE_V1,
            executionPlatform: TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
            direction: TRANSACTION.DIRECTION.OUTGOING,
            executionStatus: status,
            transactionFee,
            createdBy: loggedInUserId, // need createdBy
            executedBy: loggedInUserId, // need executedBy
            initiatedBy: loggedInUserId, // need initiatedBy
            transactionType: transactionMode,
            executionTime,
            submittedAt: executionTime,
            createdAt: new Date(createdOn),
          };
          const transactionCreated = await transactionService.rawTransactionCreation(v2Transaction);
          const { id } = transactionCreated;
          v2TransactionId = id;

          // form tx Operation data
          const txOperations = await v1TransactionMigrationUtilService.ownerManagementTxOperationData({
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
        } else {
          const { id: transactionId } = v2TransactionObj;
          // create notes and labels
          await v1TransactionMigrationUtilService.createTransactionNotesLabels({ labels, transactionId, notes, organisationId, user });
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
        }
      } catch (error) {
        logger.error(`Error while syncing owner operations`, error);
        throw error;
      }
    };

    const _addNotesTags = async ({ v1Transaction, user, networkId }) => {
      const { notes, transactionHash, labels } = v1Transaction;
      const {
        organisation: { id: organisationId },
      } = user;
      const v2TransactionObj = await transactionService.findTransactionByTransactionHashNetworkId({ transactionHash, networkId });
      if (v2TransactionObj) {
        // create notes and labels
        const { id: transactionId } = v2TransactionObj;
        await v1TransactionMigrationUtilService.createTransactionNotesLabels({ labels, transactionId, notes, organisationId, user });
        logger.info(`Notes and tags added successfully for transaction Hash :: ${transactionHash}`);
      }
    };

    const _actionStrategy = (strategyName) => {
      const strategies = [
        { name: 'MASS_PAYOUT', strategy: _massPayoutTransaction },
        { name: 'ADD_OWNER', strategy: _ownerManagement },
        { name: 'REMOVE_OWNER', strategy: _ownerManagement },
        { name: 'REPLACE_OWNER', strategy: _ownerManagement },
        { name: 'CHANGE_THRESHOLD', strategy: _ownerManagement },
      ];
      const strategy = find(propEq('name', strategyName))(strategies);
      return strategy;
    };

    const syncTransactionEventHandler = async ({ data }) => {
      const { account, networkId, user, migrationId, encryptionKey, ignoreStartStatus } = data;
      const { accountAddress } = account;
      const v1Transactions = await v1ApiService.getV1Transactions({ accountAddress, networkId, encryptionKey });
      let failedTransactions = 0;
      !ignoreStartStatus &&
        (await v1MigrationRepository.updateByWithHook({ transactionMigration: V1_MIGRATION.STATUS.STARTED }, { id: migrationId }));
      for (const v1Transaction of v1Transactions) {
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

    const syncTransaction = async ({ account, networkId, user, migrationId, encryptionKey, ignoreStartStatus }) => {
      await eventService.publishAppEvent([events.V1_MIGRATION.TRANSACTION], {
        account,
        networkId,
        user,
        migrationId,
        encryptionKey,
        ignoreStartStatus,
      });
    };

    return {
      syncTransaction,
      syncTransactionEventHandler: eventService.subscribeToAppEvent([events.V1_MIGRATION.TRANSACTION], syncTransactionEventHandler),
    };
  }
);
