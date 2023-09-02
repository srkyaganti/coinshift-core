const { define } = require('src/containerHelper');

/**
 * This is a subset of module:: safeWebhookConsumer
 * This modules is responsible for processing an external transaction and creating/updating transactions in our db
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
    ];

    const createTransaction = async ({ accountId, address, networkId, transactionReceipt }) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      const { transactionHash } = transactionReceipt;

      const transactionFee = transactionUtilService.calculateTransactionFeeFromTxReceipt(networkId, transactionReceipt);

      const block = await web3RpcInstance.eth.getBlock(transactionReceipt.blockNumber);
      const executedAt = date.timestampToDate(block.timestamp);

      await dbTransactionHook(async () => {
        const transaction = transactionRepository.create({
          accountId,
          transactionHash,
          subTransactionId: 0,
          origin: constants.TRANSACTION.ORIGIN.GNOSIS_WEBHOOK,
          executionPlatform: constants.TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
          direction: constants.TRANSACTION.DIRECTION.UNKNOWN, // TODO: update this after building operations
          executionStatus: constants.TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
          transactionFee,
          createdAt: executedAt,
          executedAt,
          submittedAt: executedAt,
        });

        const transactionId = transaction.id;

        // TODO: create transaction operations using decoding
        const transactionOperations = logDecodingService.getTransactionOperations({
          networkId,
          address,
          logs: transactionReceipt.logs,
          blockTimestamp: block.timestamp,
        });
        transactionOperations.forEach((o) => {
          o.transactionId = transactionId;
        });

        const superfluidOperations = transactionOperations.filter((o) => SUPERFLUID_OPERATIONS.includes(o.type));
        const nonSuperfluidOperations = transactionOperations.filter((o) => !SUPERFLUID_OPERATIONS.includes(o.type));

        await transactionOperationRepository.bulkCreate(nonSuperfluidOperations);
        await transactionOperationRepository.bulkCreateWithStream(superfluidOperations);
      })();
    };

    const process = async ({ accountId, networkId, address, txHash }) => {
      const safeMultiSigTxns = await gnosisApiTransactionsService.getMultiSigTransactions({
        networkId,
        safeAddress: address,
        filters: {
          transaction_hash: txHash,
        },
        limit: 1,
      });

      if (safeMultiSigTxns.some(({ safe }) => safe.toLowerCase() === address.toLowerCase())) {
        // If this is a safe transaction, it will be processed by the gnosisSafeExecutedTransactionProcessor module
        // So we skip it here
        return;
      }

      // From henceforth, we are only dealing with external transactions

      // If the transaction already exists in our db, we skip it
      const dbTxns = await transactionRepository.findAllBy(['id'], { accountId, transactionHash: txHash }, { raw: true });
      if (dbTxns.length > 0) {
        return;
      }

      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(txHash);

      // if external transaction failed, there is no need to add it to our db
      if (!transactionReceipt || transactionReceipt.status === false) {
        return;
      }

      // If the transaction is not present in our db, we create it
      await createTransaction({ accountId, address, networkId, transactionReceipt });
    };

    return {
      process,
    };
  }
);
