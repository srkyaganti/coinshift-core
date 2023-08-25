const { define } = require('src/containerHelper');
const _ = require('lodash');

/**
 * This is a subset of module:: safeWebhookConsumer
 * This modules is responsible for processing an safe multi-sig transaction and creating/updating transactions in our db
 */
module.exports = define(
  'safeExternalTransactionProcessor',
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
    userRepository,
    userService,
    userActionRepository,
    transactionDecorator: { transaction: dbTransactionHook },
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

    const buildUserActions = async ({ safeTx, isRejectTxn }) => {
      const result = [];

      for (const confirmation of safeTx.confirmations) {
        const { owner, submissionDate, transactionHash, signature } = confirmation;

        // eslint-disable-next-line no-nested-ternary
        const action = isRejectTxn
          ? transactionHash
            ? constants.TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE
            : constants.TRANSACTION.USER_ACTION_STATUS.REJECT
          : transactionHash
          ? constants.TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE
          : constants.TRANSACTION.USER_ACTION_STATUS.APPROVE;

        const user = userRepository.findBy(['id'], { walletAddress: owner });
        let userId;
        if (user) {
          userId = user.id;
        } else {
          const newUser = {
            walletAddress: owner,
            name: '',
            user_additional_info: { isVerified: 0 },
          };
          const newUserSequelizeRes = await userService.bulkCreateUsers([newUser]);
          userId = newUserSequelizeRes[0].id;
          userRepository.create({});
        }

        result.push({
          userId,
          signingAddress: owner,
          signature,
          createdAt: submissionDate,
          action,
        });
      }

      return result;
    };

    const updateTransaction = async ({ networkId, address, dbTx, safeTx, executionStatus, transactionReceipt, safeTxsInBlock, isRejectTxn }) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      const { transactionHash } = transactionReceipt;

      const transactionFee = transactionUtilService.calculateTransactionFeeFromTxnReceipt(networkId, transactionReceipt);

      const block = await web3RpcInstance.eth.getBlock(transactionReceipt.blockNumber);
      const executedAt = date.timestampToDate(block.timestamp);

      await dbTransactionHook(async () => {
        transactionRepository.update(
          {
            transactionHash,
            subTransactionId: safeTxsInBlock.findIndex((txn) => txn.transactionHash === transactionReceipt.transactionHash),
            executionStatus,
            transactionFee,
            executedAt,
          },
          dbTx.id
        );

        if (dbTx.origin === constants.TRANSACTION.ORIGIN.GNOSIS_API) {
          const operations = await logDecodingService.getTransactionOperations({
            networkId,
            address,
            logs: transactionReceipt.logs,
          });
          operations.forEach((o) => {
            o.transactionId = dbTx.id;
          });

          const superfluidOperations = operations.filter((o) => SUPERFLUID_OPERATIONS.includes(o.type));
          const nonSuperfluidOperations = operations.filter((o) => !SUPERFLUID_OPERATIONS.includes(o.type));

          await transactionOperationRepository.bulkCreate(nonSuperfluidOperations);
          await transactionOperationRepository.bulkCreateWithStream(superfluidOperations);
        }

        const userActions = await buildUserActions({ safeTx, isRejectTxn });
        userActions.forEach((userAction) => {
          userAction.transactionId = dbTx.id;
        });
        await userActionRepository.bulkCreate(userActions);
      });
    };

    const createTransaction = async ({ accountId, networkId, address, safeTx, executionStatus, transactionReceipt, safeTxsInBlock, isRejectTxn }) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      const { transactionHash } = transactionReceipt;

      const transactionFee = transactionUtilService.calculateTransactionFeeFromTxnReceipt(networkId, transactionReceipt);

      const block = await web3RpcInstance.eth.getBlock(transactionReceipt.blockNumber);
      const executedAt = date.timestampToDate(block.timestamp);

      await dbTransactionHook(async () => {
        const transaction = transactionRepository.create({
          accountId,
          transactionHash,
          subTransactionId: safeTxsInBlock.findIndex((txn) => txn.transactionHash === transactionHash),
          origin: constants.TRANSACTION.ORIGIN.GNOSIS_WEBHOOK,
          executionPlatform: constants.TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
          direction: constants.TRANSACTION.DIRECTION.UNKNOWN, // TODO: update this after building operations
          executionStatus,
          transactionFee,
          createdAt: executedAt,
          executedAt,
          submittedAt: executedAt,
          metadata: {
            input: {
              [constants.TRANSACTION.USER_ACTION_STATUS.APPROVE]: {
                nonce: safeTx.nonce,
                contractTransactionHash: isRejectTxn ? null : safeTx.txHash,
              },
              [constants.TRANSACTION.USER_ACTION_STATUS.REJECT]: {
                nonce: safeTx.nonce,
                contractTransactionHash: isRejectTxn ? safeTx.txHash : null,
              },
            },
          },
        });

        const transactionId = transaction.id;

        const transactionOperations = await logDecodingService.getTransactionOperations({
          networkId,
          address,
          logs: transactionReceipt.logs,
        });
        transactionOperations.forEach((o) => {
          o.transactionId = transactionId;
        });

        const superfluidOperations = transactionOperations.filter((o) => SUPERFLUID_OPERATIONS.includes(o.type));
        const nonSuperfluidOperations = transactionOperations.filter((o) => !SUPERFLUID_OPERATIONS.includes(o.type));

        await transactionOperationRepository.bulkCreate(nonSuperfluidOperations);
        await transactionOperationRepository.bulkCreateWithStream(superfluidOperations);

        const userActions = await buildUserActions({ safeTx, isRejectTxn });
        userActions.forEach((userAction) => {
          userAction.transactionId = transactionId;
        });
        await userActionRepository.bulkCreate(userActions);
      })();
    };

    const process = async ({ accountId, networkId, address, safeTxHash }) => {
      const safeTx = await gnosisApiTransactionsService.getTransactionBySafeTxHash({ safeTxHash, networkId });

      // if the transaction is not a safe transaction, we skip it
      if (!safeTx) {
        return;
      }

      const { nonce, blockNumber } = safeTx;

      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(safeTx.txHash);

      if (!transactionReceipt) {
        return;
      }

      const { logs } = transactionReceipt;
      const safeLogs = logs.filter((log) => log.address === address);

      const didNonceMove = safeLogs.some((e) => GNOSIS_EXECUTION_TOPICS.includes(e.topics[0]));
      const isFailedTxn = safeLogs.some((log) => log.topics[0] === constants.gnosis.EXECUTION_FAILURE_TOPIC);
      const isRejectTxn = [null, '0x', ''].includes(safeTx.data) && [null, '0', 0, '0x'].includes(safeTx.value);

      if (!didNonceMove) {
        return;
      }

      const blockLogs = await web3RpcInstance.eth.getPastLogs({
        fromBlock: blockNumber,
        toBlock: blockNumber,
        address,
        topics: [GNOSIS_EXECUTION_TOPICS],
      });
      const safeTxsInBlock = _.uniqBy(_.reverse(_.sortBy(blockLogs, ['transactionIndex'])), 'transactionHash');

      // ordering txns by origin so coinshift core txns come before gnosis txns
      const dbTxs = _.sortBy(
        await transactionRepository.getTransactionsByAccountIdNonce({
          accountId,
          nonce,
        }),
        ['origin']
      );

      if (isFailedTxn) {
        if (dbTxs.length > 0) {
          await transactionRepository.update(
            {
              executionStatus: constants.TRANSACTION.EXECUTION_STATUS.FAILED,
            },
            dbTxs.map((txn) => txn.id)
          );
        } else {
          await createTransaction({
            accountId,
            networkId,
            address,
            safeTx,
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.FAILED,
            transactionReceipt,
            safeTxsInBlock,
            isRejectTxn,
          });
        }
      } else if (isRejectTxn) {
        if (dbTxs.length > 0) {
          await transactionRepository.update(
            {
              executionStatus: constants.TRANSACTION.EXECUTION_STATUS.REJECTED,
            },
            dbTxs.map((txn) => txn.id)
          );
        } else {
          await createTransaction({
            accountId,
            networkId,
            address,
            safeTx,
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.REJECTED,
            transactionReceipt,
            safeTxsInBlock,
            isRejectTxn,
          });
        }
      } else {
        const matchedTxn = dbTxs.find(
          (txn) => txn.metadata.input[constants.TRANSACTION.USER_ACTION_STATUS.APPROVE].contractTransactionHash === safeTxHash
        );

        if (matchedTxn) {
          await updateTransaction({
            accountId,
            networkId,
            address,
            dbTx: matchedTxn,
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

        const unmatchedTxns = dbTxs.filter((txn) => txn.id !== matchedTxn?.id);
        if (unmatchedTxns.length > 0) {
          await transactionRepository.update(
            {
              executionStatus: constants.TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
            },
            unmatchedTxns.map((txn) => txn.id)
          );
        }
      }
    };

    return {
      process,
    };
  }
);
