const { define } = require('src/containerHelper');
const _ = require('lodash');
const abiDecoder = require('abi-decoder');

/**
 * This is a subset of module:: safeWebhookConsumer
 * This modules is responsible for processing an safe multi-sig transaction and creating/updating transactions in our db
 */
module.exports = define(
  'safeExecutedTransactionProcessor',
  ({
    config,
    constants,
    gnosisAssets,
    web3,
    transactionRepository,
    transactionOperationRepository,
    transactionUtilService,
    date,
    logDecodingService,
    gnosisUtils,
    transactionUserActionRepository,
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

    abiDecoder.addABI(gnosisAssets.latest.gnosisSafe.abi);
    abiDecoder.addABI(gnosisAssets.latest.multiSendCallOnlyV130.abi);

    const updateTransaction = async ({ networkId, address, dbTx, safeTx, executionStatus, transactionReceipt, subTransactionId }) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      const { transactionHash } = transactionReceipt;

      const transactionFee = transactionUtilService.calculateTransactionFeeFromTxReceipt(networkId, transactionReceipt);

      const block = await web3RpcInstance.eth.getBlock(transactionReceipt.blockNumber);
      const executedAt = date.timestampToDate(block.timestamp);

      const superfluidOperations = [];
      const nonSuperfluidOperations = [];

      if (dbTx.origin === constants.TRANSACTION.ORIGIN.GNOSIS_API) {
        const existingTxOperations = await transactionOperationRepository.findAllBy(['id'], {
          transactionId: dbTx.id,
        });

        if (existingTxOperations.length === 0) {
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
      }

      const userActions = await gnosisUtils.buildUserActionsFromSafeTx(safeTx);

      await dbTransactionHook(async () => {
        await transactionRepository.update(
          {
            transactionHash,
            subTransactionId,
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

    const createTransaction = async ({
      accountId,
      networkId,
      address,
      safeTx,
      executionStatus,
      transactionReceipt,
      subTransactionId,
      isRejectTx,
    }) => {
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
          subTransactionId,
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

    const updateTransactions = async ({ dbTxs, executionStatus }) => {
      await transactionRepository.update(
        { executionStatus },
        dbTxs.map((tx) => tx.id)
      );
    };

    const decodeMultiSendOperations = async (multiSendData) => {
      let i = 0;
      const operations = [];

      while (i < multiSendData.length) {
        const to = `0x${multiSendData.slice(i + 2, i + 42)}`;
        const value = multiSendData.slice(i + 42, i + 106);
        const dataLength = Number(`0x${multiSendData.slice(i + 106, i + 170)}`) * 2;
        const data = `0x${multiSendData.slice(i + 170, i + 170 + dataLength)}`;
        i = i + 170 + dataLength;
        operations.push({ to, value, data });
      }

      return operations;
    };

    const decodeExecTransactionData = (execTransactionData) => {
      const decodedData = abiDecoder.decodeMethod(execTransactionData);
      const [
        { value: to },
        { value },
        { value: data },
        { value: operation },
        { value: safeTxGas },
        { value: baseGas },
        { value: gasPrice },
        { value: gasToken },
        { value: refundReceiver },
        { value: signatures },
      ] = decodedData.params;
      return {
        to,
        value,
        data,
        operation,
        safeTxGas,
        baseGas,
        gasPrice,
        gasToken,
        refundReceiver,
        signatures,
      }
    }

    const getDecodedData = ({ networkId, address, subTransactionId, transactionReceipt, transaction }) => {
      switch (transactionReceipt.to.toLowerCase()) {
        case address: {
          return decodeExecTransactionData(transaction.input);
        }
        case gnosisAssets.latest.multiSendCallOnlyV130.networkAddresses[networkId]?.toLowerCase(): {
          const decodedMultisendData = abiDecoder.decodeMethod(transactionReceipt.input);
          const operations = decodeMultiSendOperations(decodedMultisendData.params[0].value);
          const operation = operations.filter(e => e.to.toLowerCase() === address)[subTransactionId];
          return decodeExecTransactionData(operation.data);
        }
        default: {
            return null;
        }
      }
    }

    const process = async ({ accountId, networkId, address, safeTxHash, txHash }) => {
      address = address.toLowerCase();
      safeTxHash = safeTxHash.toLowerCase();
      txHash = txHash.toLowerCase();

      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      web3RpcInstance.eth.abi.decodeParameter()

      const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(txHash);
      if (!transactionReceipt || transactionReceipt.status === false) {
        return;
      }

      const transaction = await web3RpcInstance.eth.getTransaction(txHash);

      const { logs, blockNumber } = transactionReceipt;

      const safeLogs = logs.filter((log) => log.address.toLowerCase() === address && GNOSIS_EXECUTION_TOPICS.includes(log.topics[0]));

      if (safeLogs.length === 0) {
        return;
      }

      const blockLogs = await web3RpcInstance.eth.getPastLogs({
        fromBlock: blockNumber,
        toBlock: blockNumber,
        address: address,
        topics: [
            GNOSIS_EXECUTION_TOPICS
        ]
      });

      const safeContract = new web3RpcInstance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, address);
      const blockNonce = await safeContract.methods.nonce().call({}, blockNumber);

      const nonce = blockNonce - blockLogs.length - _.findIndex(blockLogs, (log) => safeTxHash === (log.topics[1] ? log.topics[1] : log.data.slice(0, 66)).toLowerCase())

      const safeExecutionLog = safeLogs.find((log) => safeTxHash === (log.topics[1] ? log.topics[1] : log.data.slice(0, 66)).toLowerCase());

      const subTransactionId = _.findIndex(
          safeLogs,
          (log) => safeTxHash === (log.topics[1] ? log.topics[1] : log.data.slice(0, 66)).toLowerCase()
      );

      const isFailedTx = safeExecutionLog.topics[0] === constants.gnosis.EXECUTION_FAILURE_TOPIC;

      const decodedData = getDecodedData({ networkId, address, subTransactionId, transactionReceipt, transaction });
      if (decodedData === null) {
        return;
      }

      const isRejectTx = gnosisUtils.isRejectTx({
        data: decodedData.data,
        value: decodedData.value,
      });

      const dbTxs = await transactionRepository.getTransactionsByAccountIdNonce({
        accountId,
        nonce,
      });


      if (isFailedTx) {
        if (dbTxs.length > 0) {
          const matchedTx = dbTxs.find(
            (tx) =>
              tx.metadata.input[constants.TRANSACTION.USER_ACTION_STATUS.APPROVE].contractTransactionHash.toLowerCase() === safeTxHash.toLowerCase()
          );

          if (matchedTx) {
            await updateTransaction({
              networkId,
              address,
              dbTx: matchedTx,
              safeTx,
              executionStatus: constants.TRANSACTION.EXECUTION_STATUS.FAILED,
              transactionReceipt,
              subTransactionId,
            });
          }

          const unmatchedTxs = dbTxs.filter((tx) => tx.id !== matchedTx?.id);
          if (unmatchedTxs.length > 0) {
            await updateTransactions({
              dbTxs: unmatchedTxs,
              executionStatus: constants.TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
            });
          }
        } else {
          await createTransaction({
            accountId,
            networkId,
            address,
            safeTx,
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.FAILED,
            transactionReceipt,
            subTransactionId,
            isRejectTx,
          });
        }
      } else if (isRejectTx) {
        if (dbTxs.length > 0) {
          await updateTransactions({
            dbTxs,
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
          });
        } else {
          // await createTransaction({
          //   accountId,
          //   networkId,
          //   address,
          //   safeTx,
          //   executionStatus: constants.TRANSACTION.EXECUTION_STATUS.REJECTED,
          //   transactionReceipt,
          //   subTransactionId,
          //   isRejectTx,
          // });
        }
      } else {
        const matchedTx = dbTxs.find(
          (tx) =>
            tx.metadata.input[constants.TRANSACTION.USER_ACTION_STATUS.APPROVE].contractTransactionHash.toLowerCase() === safeTxHash.toLowerCase()
        );

        if (matchedTx) {
          await updateTransaction({
            networkId,
            address,
            dbTx: matchedTx,
            safeTx,
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
            transactionReceipt,
            subTransactionId,
          });
        } else {
          await createTransaction({
            accountId,
            networkId,
            address,
            safeTx,
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
            transactionReceipt,
            subTransactionId,
            isRejectTx,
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
