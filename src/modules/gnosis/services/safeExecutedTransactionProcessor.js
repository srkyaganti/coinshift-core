const { define } = require('src/containerHelper');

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

    const updateTransaction = async ({ accountId, networkId, address, dbTx, safeTx, executionStatus, transactionReceipt, safeTxsInBlock }) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      const { transactionHash } = transactionReceipt;

      const transactionFee = transactionUtilService.calculateTransactionFeeFromTxnReceipt(networkId, transactionReceipt);

      const block = await web3RpcInstance.eth.getBlock(transactionReceipt.blockNumber);
      const executedAt = date.timestampToDate(block.timestamp);

      await dbTransactionHook(async () => {
        transactionRepository.update({
          transactionHash: transactionReceipt.transactionHash,
          subTransactionId: safeTxsInBlock.findIndex((txn) => txn.transactionHash === transactionReceipt.transactionHash),
          executionStatus,
          transactionFee,
          executedAt,
        }, dbTx.id);

        // update operations if no existing operations just to fix cashflow

        // TODO: create transaction user actions
      });
    };

    const createTransaction = async ({ accountId, networkId, address, safeTx, executionStatus, transactionReceipt, safeTxsInBlock }) => {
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
              },
              [constants.TRANSACTION.USER_ACTION_STATUS.REJECT]: {
                nonce: safeTx.nonce,
              }
            }
          }
        });

        const transactionId = transaction.id;

        // TODO: create transaction operations using decoding
        const transactionOperations = logDecodingService.getTransactionOperations({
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

        // TODO: create transaction user actions
      })();
    };

    const process = async ({ accountId, networkId, address, safeTxHash, txHash }) => {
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
      const blockLogs = await web3RpcInstance.eth.getPastLogs({
        fromBlock: blockNumber,
        toBlock: blockNumber,
        address,
        topics:[
          GNOSIS_EXECUTION_TOPICS
        ]
      });
      const safeTxsInBlock = _.uniqBy(blockLogs, 'transactionHash');

      const didNonceMove = safeLogs.some((e) => GNOSIS_EXECUTION_TOPICS.includes(e.topics[0]));
      const isFailedTxn =  safeLogs.some((log) => log.topics[0] === constants.gnosis.EXECUTION_FAILURE_TOPIC);
      const isRejectTxn = [null, '0x', ''].includes(safeTxn.data) && [null, '0', 0, '0x'].includes(safeTxn.value);

      // ordering txns by origin so coinshift core txns come before gnosis txns
      const dbTxs = _.sortBy(await transactionRepository.getTransactionsByAccountIdNonce({ accountId, nonce }), ['origin']);

      if (!didNonceMove) {
        return;
      }

      if (isFailedTxn) {
        if (dbTxs.length > 0) {
          await transactionRepository.update({
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.FAILED,
          }, dbTxs.map((txn) => txn.id));
        } else {
          await createTransaction({
            accountId,
            networkId,
            address,
            safeTx,
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.FAILED,
            transactionReceipt,
            safeTxsInBlock,
          })
        }
      } else {
        if (isRejectTxn) {
          if (dbTxs.length > 0) {
            await transactionRepository.update({
              executionStatus: constants.TRANSACTION.EXECUTION_STATUS.REJECTED,
            }, dbTxs.map((txn) => txn.id));
          } else {
            await createTransaction({
              accountId,
              networkId,
              address,
              safeTx,
              executionStatus: constants.TRANSACTION.EXECUTION_STATUS.REJECTED,
              transactionReceipt,
              safeTxsInBlock,
            })
          }
        } else {
          const matchedTxn = dbTxs.find((txn) => txn.metadata.input[constants.TRANSACTION.USER_ACTION_STATUS.APPROVE].contractTransactionHash === safeTxHash);

          if (matchedTxn) {

            // executed on gnosis with hash t1
            // executed on cc with hash t2
            // gnosis txn success but event not arrived
            // cc txn failed on chain
            // cc callback updated as txn failed with hash t2
            // gnosis hook received as success with tx hash t1


            // update txn as successful
            // overwrite transactionHash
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
            await transactionRepository.update({
              executionStatus: constants.TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
            }, unmatchedTxns.map((txn) => txn.id));
          }
        }
      }







      if (safeMultiSigTxns.some(({ safe }) => safe.toLowerCase() === address.toLowerCase())) {
        // If this is a safe transaction, it will be processed by the gnosisSafeExecutedTransactionProcessor module
        // So we skip it here
        return;
      }

      // From henceforth, we are only dealing with external transactions

      // If the transaction already exists in our db, we skip it
      const dbTxns = await transactionRepository.findAllBy(['id'], {
        accountId,
        transactionHash: txHash,
      }, { raw: true });
      if (dbTxns.length > 0) {
        return;
      }


      const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(txHash);

      // if external transaction failed, there is no need to add it to our db
      if (!transactionReceipt || transactionReceipt.status === false) {
        return;
      }

      // If the transaction is not present in our db, we create it
      await createTransaction({ accountId, networkId, transactionReceipt });
    };

    return {
      process,
    };
  },
);
