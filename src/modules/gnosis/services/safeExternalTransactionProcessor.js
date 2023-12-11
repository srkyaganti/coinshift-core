const { define } = require('src/containerHelper');

/**
 * This is a subset of module:: safeWebhookConsumer
 * This modules is responsible for processing an external, unknown transaction and creating/updating transactions in our db
 */
module.exports = define(
  'safeExternalTransactionProcessor',
  ({
    awsService,
    config,
    constants,
    web3,
    transactionRepository,
    transactionOperationRepository,
    transactionUtilService,
    date,
    logDecodingService,
    streamPayoutRepository,
    logger,
    transactionDecorator: { transaction: dbTransactionHook },
  }) => {
    const GNOSIS_EXECUTION_TOPICS = [constants.gnosis.EXECUTION_FAILURE_TOPIC, constants.gnosis.EXECUTION_SUCCESS_TOPIC];

    const SUPERFLUID_OPERATIONS = [
      constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_OUTGOING_STREAM,
      constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_STOP_STREAM,
      constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_UPDATE_STREAM,
    ];

    const createTransaction = async ({ accountId, address, networkId, transactionReceipt }) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      const { transactionHash } = transactionReceipt;

      let transactionFee = 0;
      try {
        transactionFee = transactionUtilService.calculateTransactionFeeFromTxReceipt(networkId, transactionReceipt);
      } catch (transactionFeeError) {
        logger.error(transactionFeeError);
      }

      const block = await web3RpcInstance.eth.getBlock(transactionReceipt.blockNumber);
      const executedAt = date.timestampToDate(block.timestamp);

      const transactionOperations = await logDecodingService.getTransactionOperations({
        networkId,
        address,
        logs: transactionReceipt.logs,
        blockTimestamp: block.timestamp,
      });

      await dbTransactionHook(async () => {
        const transaction = await transactionRepository.create({
          accountId,
          transactionHash,
          subTransactionId: 0,
          origin: constants.TRANSACTION.ORIGIN.GNOSIS_API,
          executionPlatform: constants.TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
          transactionType: constants.TRANSACTION.TRANSACTION_TYPES.INCOMING,
          direction: constants.TRANSACTION.DIRECTION.INCOMING,
          executionStatus: constants.TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
          transactionFee,
          createdAt: executedAt,
          executedAt,
          submittedAt: executedAt,
        });

        const transactionId = transaction.id;
        transactionOperations.forEach((o) => {
          o.transactionId = transactionId;
        });

        const superfluidOperations = transactionOperations.filter((o) => SUPERFLUID_OPERATIONS.includes(o.type));
        const nonSuperfluidOperations = transactionOperations.filter((o) => !SUPERFLUID_OPERATIONS.includes(o.type));

        await transactionOperationRepository.bulkCreate(nonSuperfluidOperations);
        await transactionOperationRepository.bulkCreateWithStream(superfluidOperations);
      })();
    };

    const updateTransaction = async ({ dbTxn, networkId, address, transactionReceipt }) => {
      if (dbTxn.origin !== constants.TRANSACTION.ORIGIN.GNOSIS_API) {
        return;
      }

      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const block = await web3RpcInstance.eth.getBlock(transactionReceipt.blockNumber);

      const transactionOperations = await logDecodingService.getTransactionOperations({
        networkId,
        address,
        logs: transactionReceipt.logs,
        blockTimestamp: block.timestamp,
      });

      const transactionId = dbTxn.id;
      transactionOperations.forEach((o) => {
        o.transactionId = transactionId;
      });
      const superfluidOperations = transactionOperations.filter((o) => SUPERFLUID_OPERATIONS.includes(o.type));
      const nonSuperfluidOperations = transactionOperations.filter((o) => !SUPERFLUID_OPERATIONS.includes(o.type));

      await dbTransactionHook(async () => {
        const existingOperationIds = (await transactionOperationRepository.findAllBy(['id'], { transactionId }, { raw: true })).map((o) => o.id);
        if (existingOperationIds.length > 0) {
          await streamPayoutRepository.deleteByTransactionOperationId(existingOperationIds);
          await transactionOperationRepository.deleteByTransactionId(transactionId);
        }
        if (nonSuperfluidOperations.length > 0) {
          await transactionOperationRepository.bulkCreate(nonSuperfluidOperations);
        }
        if (superfluidOperations.length > 0) {
          await transactionOperationRepository.bulkCreateWithStream(superfluidOperations);
        }
      })();
    };

    const process = async ({ accountId, networkId, address, txHash }) => {
      address = address.toLowerCase();

      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(txHash);

      // if external transaction failed, there is no need to add it to our db
      if (!transactionReceipt || transactionReceipt.status === false) {
        return;
      }

      const safeTxs = transactionReceipt.logs.filter(
        (log) => log.address.toLowerCase() === address && GNOSIS_EXECUTION_TOPICS.includes(log.topics[0])
      );

      if (safeTxs.length > 0) {
        await awsService.sendMessagesToQueue({
          queueUrl: config.gnosis.webhook.historicQueueUrl, // should I push to liveQueueUrl?
          messages: safeTxs.map((log) => ({
            address,
            chainId: networkId.toString(),
            type: 'EXECUTED_MULTISIG_TRANSACTION',
            safeTxHash: log.data.slice(0, 66),
            txHash,
          })),
        });
        return;
      }

      // From henceforth, we are only dealing with external transactions
      const dbTxn = await transactionRepository.findBy(undefined, { accountId, transactionHash: txHash }, { raw: true });
      if (dbTxn) {
        await updateTransaction({
          dbTxn,
          networkId,
          address,
          transactionReceipt,
        });
      } else {
        // If the transaction is not present in our db, we create it
        await createTransaction({ accountId, address, networkId, transactionReceipt });
      }
    };

    return {
      process,
    };
  }
);
