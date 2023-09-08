const { define } = require('src/containerHelper');
const _ = require('lodash');

/**
 * This is a subset of module:: safeWebhookConsumer
 * This modules is responsible for processing an safe multi-sig transaction and creating/updating transactions in our db
 */
module.exports = define(
  'safeExecutedTransactionProcessor',
  ({
    config,
    constants,
    gnosisApiTransactionsService,
    web3,
    transactionRepository,
    transactionOperationRepository,
    transactionUtilService,
    date,
    logDecodingService,
    gnosisUtils,
    transactionUserActionRepository,
    transactionDecorator: { transaction: dbTransactionHook },
    logger,
  }) => {
    const SUPERFLUID_OPERATIONS = [
      constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_OUTGOING_STREAM,
      constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_STOP_STREAM,
      constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_UPDATE_STREAM,
      constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_TRANSFER,
      constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_APPROVE,
      constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_TRANSFER_FROM,
      constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_INCREASE_ALLOWANCE,
      constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_DECREASE_ALLOWANCE,
    ];

    const GNOSIS_EXECUTION_TOPICS = [constants.gnosis.EXECUTION_FAILURE_TOPIC, constants.gnosis.EXECUTION_SUCCESS_TOPIC];

    const updateTransaction = async ({ networkId, address, dbTx, safeTx, executionStatus, transactionReceipt, safeTxsInBlock }) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      const { transactionHash } = transactionReceipt;

      const transactionFee = transactionUtilService.calculateTransactionFeeFromTxReceipt(networkId, transactionReceipt);

      const block = await web3RpcInstance.eth.getBlock(transactionReceipt.blockNumber);
      const executedAt = date.timestampToDate(block.timestamp);

      const superfluidOperations = [];
      const nonSuperfluidOperations = [];

      if (dbTx.origin === constants.TRANSACTION.ORIGIN.GNOSIS_API) {
        const operations = await logDecodingService.getTransactionOperations({
          networkId,
          address,
          logs: transactionReceipt.logs,
          blockTimestamp: block.timestamp,
        });
        operations.forEach((o) => {
          o.transactionId = dbTx.id;
        });

        superfluidOperations.push(...operations.filter((o) => SUPERFLUID_OPERATIONS.includes(o.type)));
        nonSuperfluidOperations.push(...operations.filter((o) => !SUPERFLUID_OPERATIONS.includes(o.type)));
      }

      const userActions = await gnosisUtils.buildUserActionsFromSafeTx(safeTx);

      await dbTransactionHook(async () => {
        await transactionRepository.update(
          {
            transactionHash,
            subTransactionId: safeTxsInBlock.findIndex((tx) => tx.transactionHash === transactionReceipt.transactionHash),
            executionStatus,
            transactionFee,
            executedAt,
          },
          dbTx.id
        );

        if (dbTx.origin === constants.TRANSACTION.ORIGIN.GNOSIS_API) {
          await transactionOperationRepository.bulkCreate(nonSuperfluidOperations);
          await transactionOperationRepository.bulkCreateWithStream(superfluidOperations);
        }

        userActions.forEach((userAction) => {
          userAction.transactionId = dbTx.id;
        });
        await transactionUserActionRepository.bulkCreate(userActions);
      })();
    };

    const createTransaction = async ({ accountId, networkId, address, safeTx, executionStatus, transactionReceipt, safeTxsInBlock, isRejectTx }) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      const { transactionHash } = transactionReceipt;

      const transactionFee = transactionUtilService.calculateTransactionFeeFromTxReceipt(networkId, transactionReceipt);

      const block = await web3RpcInstance.eth.getBlock(transactionReceipt.blockNumber);
      const executedAt = date.timestampToDate(block.timestamp);

      const transactionOperations = await logDecodingService.getTransactionOperations({
        networkId,
        address,
        logs: transactionReceipt.logs,
        blockTimestamp: block.timestamp,
      });

      const userActions = await gnosisUtils.buildUserActionsFromSafeTx(safeTx);

      await dbTransactionHook(async () => {
        const transaction = await transactionRepository.create({
          accountId,
          transactionHash,
          subTransactionId: safeTxsInBlock.findIndex((tx) => tx.transactionHash === transactionHash),
          origin: constants.TRANSACTION.ORIGIN.GNOSIS_API,
          executionPlatform: constants.TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
          transactionType: constants.TRANSACTION.TRANSACTION_TYPES.UNKNOWN,
          direction: constants.TRANSACTION.DIRECTION.UNKNOWN,
          executionStatus,
          transactionFee,
          createdAt: executedAt,
          executedAt,
          submittedAt: executedAt,
          metadata: {
            input: {
              [constants.TRANSACTION.USER_ACTION_STATUS.APPROVE]: {
                nonce: safeTx.nonce,
                contractTransactionHash: isRejectTx ? null : safeTx.safeTxHash,
              },
              [constants.TRANSACTION.USER_ACTION_STATUS.REJECT]: {
                nonce: safeTx.nonce,
                contractTransactionHash: isRejectTx ? safeTx.safeTxHash : null,
              },
            },
          },
        });

        const transactionId = transaction.id;

        transactionOperations.forEach((o) => {
          o.transactionId = transactionId;
        });

        const superfluidOperations = transactionOperations.filter((o) => SUPERFLUID_OPERATIONS.includes(o.type));
        const nonSuperfluidOperations = transactionOperations.filter((o) => !SUPERFLUID_OPERATIONS.includes(o.type));

        await transactionOperationRepository.bulkCreate(nonSuperfluidOperations);
        await transactionOperationRepository.bulkCreateWithStream(superfluidOperations);

        userActions.forEach((userAction) => {
          userAction.transactionId = transactionId;
        });
        await transactionUserActionRepository.bulkCreate(userActions);
      })();
    };

    const updateTransactions = async ({ networkId, dbTxs, safeTx, executionStatus, transactionReceipt, safeTxsInBlock }) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const { transactionHash } = transactionReceipt;

      const transactionFee = transactionUtilService.calculateTransactionFeeFromTxReceipt(networkId, transactionReceipt);
      const block = await web3RpcInstance.eth.getBlock(transactionReceipt.blockNumber);
      const executedAt = date.timestampToDate(block.timestamp);

      const userActions = await gnosisUtils.buildUserActionsFromSafeTx(safeTx);

      await dbTransactionHook(async () => {
        await transactionRepository.update(
          {
            transactionHash,
            subTransactionId: safeTxsInBlock.findIndex((tx) => tx.transactionHash === transactionHash),
            executionStatus,
            transactionFee,
            executedAt,
          },
          dbTxs.map((tx) => tx.id)
        );
        for (const dbTx in dbTxs) {
          userActions.forEach((userAction) => {
            userAction.transactionId = dbTx.id;
          });
          await transactionUserActionRepository.bulkCreate(userActions);
        }
      })();
    };

    const process = async ({ accountId, networkId, address, safeTxHash, txHash }) => {
      let safeTx = await gnosisApiTransactionsService.getTransactionBySafeTxHash({ safeTxHash, networkId });

      // if the transaction is not a safe transaction, we skip it
      if (!safeTx.success || safeTx.transaction.safe !== address) {
        return;
      }

      safeTx = safeTx.transaction;

      const { nonce } = safeTx;

      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(txHash);

      if (!transactionReceipt) {
        return;
      }

      const { logs, blockNumber } = transactionReceipt;
      const safeLogs = logs.filter((log) => log.address === address);

      const didNonceMove = safeLogs.some((e) => GNOSIS_EXECUTION_TOPICS.includes(e.topics[0]));

      if (!didNonceMove) {
        return;
      }

      const safeExecutionLogs = safeLogs.filter(
        (log) => GNOSIS_EXECUTION_TOPICS.includes(log.topics[0]) && safeTxHash === (log.topics[1] ? log.topics[1] : log.data.slice(0, 66))
      );

      const isFailedTx = safeExecutionLogs.some((log) => log.topics[0] === constants.gnosis.EXECUTION_FAILURE_TOPIC);
      const isRejectTx = gnosisUtils.isRejectTx(safeTx);

      const getPastLogsOptions = {
        fromBlock: blockNumber,
        toBlock: blockNumber,
        address,
        topics: [GNOSIS_EXECUTION_TOPICS],
      };

      logger.info(`getPastLogsOptions: ${JSON.stringify(getPastLogsOptions)}`);

      const blockLogs = await web3RpcInstance.eth.getPastLogs(getPastLogsOptions);

      const safeTxsInBlock = _.uniqBy(_.reverse(_.sortBy(blockLogs, ['transactionIndex'])), 'transactionHash');

      // ordering txs by origin so coinshift core txs come before gnosis txs
      const dbTxs = _.sortBy(
        await transactionRepository.getTransactionsByAccountIdNonce({
          accountId,
          nonce,
        }),
        ['origin']
      );

      if (isFailedTx) {
        if (dbTxs.length > 0) {
          await updateTransactions({
            networkId,
            dbTxs,
            safeTx,
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.FAILED,
            transactionReceipt,
            safeTxsInBlock,
          });
        } else {
          await createTransaction({
            accountId,
            networkId,
            address,
            safeTx,
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.FAILED,
            transactionReceipt,
            safeTxsInBlock,
            isRejectTx,
          });
        }
      } else if (isRejectTx) {
        if (dbTxs.length > 0) {
          await updateTransactions({
            networkId,
            dbTxs,
            safeTx,
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.REJECTED,
            transactionReceipt,
            safeTxsInBlock,
          });
        } else {
          await createTransaction({
            accountId,
            networkId,
            address,
            safeTx,
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.REJECTED,
            transactionReceipt,
            safeTxsInBlock,
            isRejectTx,
          });
        }
      } else {
        const matchedTx = dbTxs.find(
          (tx) => tx.metadata.input[constants.TRANSACTION.USER_ACTION_STATUS.APPROVE].contractTransactionHash === safeTxHash
        );

        if (matchedTx) {
          await updateTransaction({
            accountId,
            networkId,
            address,
            dbTx: matchedTx,
            safeTx,
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
            transactionReceipt,
            safeTxsInBlock,
          });
        } else {
          await createTransaction({
            accountId,
            networkId,
            address,
            safeTx,
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
            transactionReceipt,
            safeTxsInBlock,
          });
        }

        const unmatchedTxs = dbTxs.filter((tx) => tx.id !== matchedTx?.id);
        if (unmatchedTxs.length > 0) {
          await transactionRepository.update(
            {
              executionStatus: constants.TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
            },
            unmatchedTxs.map((tx) => tx.id)
          );
        }
      }
    };

    return {
      process,
    };
  }
);
