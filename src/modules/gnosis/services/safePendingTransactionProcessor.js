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
    signingService,
    transactionUserActionRepository,
    config,
    web3,
    gnosisAssets,
    transactionDecorator: { transaction: dbTransactionHook },
    lock,
  }) => {
    const SIMPLE_SIGN = 'simpleSign';
    const EIP_721_SIGN = 'eip712Sign';

    const gnosisSafeVersionAbi = [
      {
        constant: true,
        inputs: [],
        name: 'VERSION',
        outputs: [{ name: '', type: 'string' }],
        payable: false,
        stateMutability: 'view',
        type: 'function',
      },
    ];

    const createTx = async ({ networkId, accountId, safeTx }) => {
      const userActions = await gnosisUtils.buildUserActionsFromSafeTx(safeTx);

      const rejectMetadata = {
        to: safeTx.safe,
        value: 0,
        data: '0x',
        operation: 0,
        gasToken: constants.ZERO_ADDRESS,
        safeTxGas: safeTx.safeTxGas,
        baseGas: safeTx.baseGas,
        gasPrice: safeTx.gasPrice,
        refundReceiver: constants.ZERO_ADDRESS,
        nonce: safeTx.nonce,
      };

      const rejectContractTransactionHash = await gnosisUtils.getContractTransactionHash({
        networkId,
        safeAddress: safeTx.safe,
        ...rejectMetadata,
      });

      const approveMetadata = {
        to: safeTx.to,
        value: safeTx.value,
        data: safeTx.data ?? '0x',
        operation: safeTx.operation,
        gasToken: safeTx.gasToken,
        safeTxGas: safeTx.safeTxGas,
        baseGas: safeTx.baseGas,
        gasPrice: safeTx.gasPrice,
        refundReceiver: safeTx.refundReceiver,
        nonce: safeTx.nonce,
      };

      const eip712ApprovedTransactionHash = await signingService.eip712Signer({
        accountAddress: safeTx.safe,
        networkId,
        gnosisSafeVersionAbi,
        metadata: approveMetadata,
      });

      const eip712RejectedTransactionHash = await signingService.eip712Signer({
        accountAddress: safeTx.safe,
        networkId,
        gnosisSafeVersionAbi,
        metadata: rejectMetadata,
      });

      await dbTransactionHook(async () => {
        const transaction = await transactionRepository.create({
          accountId,
          origin: constants.TRANSACTION.ORIGIN.GNOSIS_API,
          executionPlatform: constants.TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
          transactionType: constants.TRANSACTION.TRANSACTION_TYPES.UNKNOWN,
          direction: constants.TRANSACTION.DIRECTION.UNKNOWN,
          executionStatus: constants.TRANSACTION.EXECUTION_STATUS.CREATED,
          createdAt: safeTx.submissionDate,
          metadata: {
            input: {
              [constants.TRANSACTION.USER_ACTION_STATUS.APPROVE]: {
                ...approveMetadata,
                contractTransactionHash: safeTx.safeTxHash,
              },
              [constants.TRANSACTION.USER_ACTION_STATUS.REJECT]: {
                ...rejectMetadata,
                contractTransactionHash: rejectContractTransactionHash,
              },
            },
          },
          signingData: {
            defaultSigningStrategy: {
              [constants.TRANSACTION.USER_ACTION_STATUS.APPROVE]: { type: SIMPLE_SIGN, data: safeTx.safeTxHash },
              [constants.TRANSACTION.USER_ACTION_STATUS.REJECT]: { type: SIMPLE_SIGN, data: rejectContractTransactionHash },
            },
            eip712SigningStrategy: {
              [constants.TRANSACTION.USER_ACTION_STATUS.APPROVE]: { type: EIP_721_SIGN, data: eip712ApprovedTransactionHash },
              [constants.TRANSACTION.USER_ACTION_STATUS.REJECT]: { type: EIP_721_SIGN, data: eip712RejectedTransactionHash },
            },
          },
        });

        const transactionId = transaction.id;

        userActions.forEach((userAction) => {
          userAction.transactionId = transactionId;
        });
        await transactionUserActionRepository.bulkCreate(userActions);
      })();
    };

    const process = async ({ accountId, networkId, address, safeTxHash }) => {
      address = address.toLowerCase();

      // take a redis lock on networkId#address#safeTxHash for 1 minute
      const eventLock = await lock.constructRedisLock();
      await lock.lockResource(eventLock, `${networkId}#${address}#${safeTxHash}`, 1000 * 60);

      let safeTx = await gnosisApiTransactionsService.getTransactionBySafeTxHash({ networkId, safeTxHash });

      // if the transaction is not a safe transaction, we skip it
      if (!safeTx.success || safeTx.transaction.safe.toLowerCase() !== address) {
        return;
      }

      safeTx = safeTx.transaction;

      const { nonce } = safeTx;

      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const safeContract = new web3RpcInstance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, safeTx.safe);
      const currentNonce = await safeContract.methods.nonce().call();

      if (nonce < currentNonce) {
        return;
      }

      // From henceforth, we are only dealing with pending safe transactions
      // the required operations are to either create a transaction or update the transaction with user actions

      const dbTxns = await transactionRepository.getTransactionsByAccountIdNonce({ accountId, nonce });

      const isRejectTx = gnosisUtils.isRejectTx(safeTx);

      if (isRejectTx) {
        if (dbTxns.length !== 0) {
          const userActions = await gnosisUtils.buildUserActionsFromSafeTx(safeTx);
          await dbTransactionHook(async () => {
            for (const dbTxn of dbTxns) {
              userActions.forEach((userAction) => {
                userAction.transactionId = dbTxn.id;
              });
              await transactionUserActionRepository.bulkCreate(userActions);
            }
          })();
        }
      } else {
        const matchedTx = dbTxns.find(
          (tx) =>
            tx.metadata.input[constants.TRANSACTION.USER_ACTION_STATUS.APPROVE].contractTransactionHash.toLowerCase() === safeTxHash.toLowerCase()
        );
        if (matchedTx) {
          const userActions = await gnosisUtils.buildUserActionsFromSafeTx(safeTx);
          userActions.forEach((userAction) => {
            userAction.transactionId = matchedTx.id;
          });
          await transactionUserActionRepository.bulkCreate(userActions);
        } else {
          await createTx({
            networkId,
            accountId,
            safeTx,
          });
        }
      }

      // release the lock
      await lock.unlockResource(eventLock);
    };

    return {
      process,
    };
  }
);
