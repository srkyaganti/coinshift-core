const { define } = require('src/containerHelper');

/**
 * This is a subset of module:: webhookConsumer
 * This modules is responsible for processing off chain txn changes i.e., creating off chain txns, adding signatures to off chain txns, etc.
 */
module.exports = define(
  'safePendingTransactionProcessor',
  ({
    constants,
    gnosisApiTransactionsService,
    transactionRepository,
    gnosisUtils,
    date,
    userActionRepository,
    transactionDecorator: { transaction: dbTransactionHook },
  }) => {
    const createTx = async ({ networkId, accountId, safeTx }) => {
      const userActions = gnosisUtils.buildUserActionsFromSafeTx(safeTx);

      const rejectMetadata = {
        to: safeTx.safe,
        value: 0,
        data: '0x',
        operation: 0,
        gasToken: constants.ZERO_ADDRESS,
        safeTxGas: safeTx.safeTxGas,
        baseGas: safeTx.baseGas,
        gasPrice: safeTx.gasPrice,
        refundReceiver: constants.COINSHIFT_ADDRESS,
        nonce: safeTx.nonce,
      };

      const rejectContractTransactionHash = await gnosisUtils.getContractTransactionHash({
        networkId,
        safeAddress: safeTx.safe,
        ...rejectMetadata,
      });

      await dbTransactionHook(async () => {
        const transaction = transactionRepository.create({
          accountId,
          origin: constants.TRANSACTION.ORIGIN.GNOSIS_WEBHOOK,
          executionPlatform: constants.TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
          direction: constants.TRANSACTION.DIRECTION.UNKNOWN, // TODO: update this after building operations
          executionStatus: constants.TRANSACTION.EXECUTION_STATUS.CREATED,
          createdAt: date.timestampToDate(safeTx.submissionDate),
          metadata: {
            input: {
              [constants.TRANSACTION.USER_ACTION_STATUS.APPROVE]: {
                to: safeTx.to,
                value: safeTx.value,
                data: safeTx.data,
                operation: safeTx.operation,
                gasToken: safeTx.gasToken,
                safeTxGas: safeTx.safeTxGas,
                baseGas: safeTx.baseGas,
                gasPrice: safeTx.gasPrice,
                refundReceiver: safeTx.refundReceiver,
                nonce: safeTx.nonce,
                contractTransactionHash: safeTx.safeTxHash,
              },
              [constants.TRANSACTION.USER_ACTION_STATUS.REJECT]: {
                ...rejectMetadata,
                contractTransactionHash: rejectContractTransactionHash,
              },
            },
          },
        });

        const transactionId = transaction.id;

        userActions.forEach((userAction) => {
          userAction.transactionId = transactionId;
        });
        await userActionRepository.bulkCreate(userActions);
      })();
    };

    const process = async ({ accountId, networkId, safeTxHash }) => {
      const safeTx = await gnosisApiTransactionsService.getTransactionBySafeTxHash({ networkId, safeTxHash });

      if (!safeTx || safeTx.isExecuted) {
        return;
      }

      const { nonce } = safeTx;

      // From henceforth, we are only dealing with pending safe transactions
      // the required operations are to either create a transaction or update the transaction with user actions

      const dbTxns = await transactionRepository.getTransactionsByAccountIdNonce(['id'], { accountId, nonce }, { raw: true });

      const isRejectTx = gnosisUtils.isRejectTx(safeTx);

      if (isRejectTx) {
        if (dbTxns.length !== 0) {
          // add reject to all db Txns
        }
      } else {
        const matchedTx = dbTxns.find((tx) => tx.metadata.input[constants.TRANSACTION.USER_ACTION_STATUS.APPROVE] === safeTxHash);
        if (matchedTx) {
          // add user actions
        } else {
          // create transaction
          await createTx({
            networkId,
            accountId,
            safeTx,
          });
        }
      }
    };

    return {
      process,
    };
  }
);
