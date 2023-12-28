const { define } = require('src/containerHelper');
const _ = require('lodash');
const abiDecoder = require('abi-decoder');
const sortBy = require('lodash/sortBy');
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
    logger,
    logDecodingService,
    traceDecodingService,
    gnosisUtils,
    transactionUserActionRepository,
    transactionDecorator: { transaction: dbTransactionHook },
    signingService,
    streamPayoutRepository,
    userService,
    transactionNotesRepository,
    transactionOperationMetadataRepository,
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

    const { APPROVE, REJECT, APPROVE_EXECUTE, REJECT_EXECUTE } = constants.TRANSACTION.USER_ACTION_STATUS;

    const EXECUTE_ACTIONS = [APPROVE_EXECUTE, REJECT_EXECUTE];

    abiDecoder.addABI(gnosisAssets.latest.gnosisSafe.abi);
    abiDecoder.addABI(gnosisAssets.latest.multiSendCallOnlyV130.abi);

    const getOrCreateUserId = async ({ walletAddress }) => {
      const user = await userService.findUserByWalletAddress(walletAddress);

      let userId;
      if (user) {
        userId = user.id;
      } else {
        const newUser = {
          walletAddress,
          name: '',
          isActive: false,
          user_additional_info: { isVerified: 0 },
        };
        const newUserSequelizeRes = await userService.bulkCreateUsers([newUser]);
        userId = newUserSequelizeRes[0].id;
      }

      return userId;
    };

    const buildUserActionsFromDecodedData = async ({
      web3RpcInstance,
      safeContract,
      networkId,
      address,
      safeTxHash,
      decodedData,
      nonce,
      transactionReceipt,
      isRejectTx,
    }) => {
      const { blockNumber } = transactionReceipt;
      const block = await web3RpcInstance.eth.getBlock(blockNumber);
      const createdAt = date.timestampToDate(block.timestamp);

      const owners = (await safeContract.methods.getOwners().call({}, blockNumber)).map((o) => o.toLowerCase());

      const { signatures } = decodedData;

      const signaturesList = signatures
        .slice(2)
        .match(/.{1,130}/g)
        .map((s) => `0x${s}`);
      const userActionPromises = signaturesList.map(async (signature) => {
        const isAutoApprovedSignature = _.endsWith(signature, `000000000000000000000000000000000000000000000000000000000000000001`);
        if (isAutoApprovedSignature) {
          const signingAddress = `0x${signature.slice(26, 66).toLowerCase()}`;
          const userId = await getOrCreateUserId({ walletAddress: signingAddress });

          const action = isRejectTx ? REJECT_EXECUTE : APPROVE_EXECUTE;

          return {
            userId,
            signingAddress,
            signature,
            createdAt,
            action,
          };
        }
        const eipSigningData = await signingService.eip712Signer({
          accountAddress: address,
          networkId,
          gnosisSafeVersionAbi: gnosisAssets.latest.gnosisSafe.abi,
          metadata: { ..._.omit(decodedData, ['signatures']), nonce },
        });

        let eipSigningAddress;
        try {
          eipSigningAddress = web3.eipVerify(signature, eipSigningData).toLowerCase();
        } catch (error) {
          logger.error(error);
        }
        const simpleSigningAddress = web3.verify(safeTxHash, signature).toLowerCase();
        // eslint-disable-next-line no-nested-ternary
        const signingAddress = eipSigningAddress
          ? owners.some(e => e.toLowerCase() === eipSigningAddress.toLowerCase())
            ? eipSigningAddress
            : simpleSigningAddress
          : simpleSigningAddress;

        const userId = await getOrCreateUserId({ walletAddress: signingAddress });

        const action = isRejectTx ? REJECT : APPROVE;

        return {
          userId,
          signingAddress,
          signature,
          createdAt,
          action,
        };
      });

      const userActions = await Promise.all(userActionPromises);

      // if no execute action found, add one
      if (!userActions.some((ua) => EXECUTE_ACTIONS.includes(ua.action))) {
        const signingAddress = transactionReceipt.from.toLowerCase();
        if (owners.some(e => e.toLowerCase() === signingAddress.toLowerCase())) {
          const action = isRejectTx ? REJECT_EXECUTE : APPROVE_EXECUTE;
          const userId = await getOrCreateUserId({ walletAddress: signingAddress });
          userActions.push({
            userId,
            signingAddress,
            createdAt,
            action,
          });
        }
      }

      return userActions;
    };

    const getTransactionLogs = ({ address, transactionReceipt, subTransactionId }) => {
      const { logs } = transactionReceipt ?? { logs: [] };

      const result = [];
      let currentGroup = [];

      logs.forEach((log) => {
        // Check if the log matches the condition
        if (log.address.toLowerCase() === address && GNOSIS_EXECUTION_TOPICS.includes(log.topics[0])) {
          result.push(currentGroup);
          currentGroup = [];
        } else {
          // If the log doesn't match the condition, add it to the current group
          currentGroup.push(log);
        }
      });

      // Don't forget to add the last group if it's not empty
      if (currentGroup.length > 0) {
        result.push(currentGroup);
      }

      if (result[subTransactionId] === undefined) {
        logger.error(`Subtransaction ${subTransactionId} not found in transaction ${transactionReceipt.transactionHash} for address ${address}`);
      }
      return result[subTransactionId] ?? [];
    };

    const updateTransaction = async ({
      networkId,
      address,
      dbTx,
      safeTxHash,
      decodedData,
      nonce,
      executionStatus,
      transactionReceipt,
      subTransactionId,
      isRejectTx,
    }) => {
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

      const superfluidOperations = [];
      const nonSuperfluidOperations = [];

      if (dbTx.origin === constants.TRANSACTION.ORIGIN.GNOSIS_API) {
        const logOperations = await logDecodingService.getTransactionOperations({
          networkId,
          address,
          logs: getTransactionLogs({ address, transactionReceipt, subTransactionId }),
          blockTimestamp: block.timestamp,
        });
        const traceOperations = await traceDecodingService.getTransactionOperations({
          networkId,
          address,
          transactionReceipt,
          blockTimestamp: block.timestamp,
        });
        const operations = sortBy([...logOperations, ...traceOperations], 'transactionOperationId');
        operations.forEach((o) => {
          o.transactionId = dbTx.id;
        });

        superfluidOperations.push(...operations.filter((o) => SUPERFLUID_OPERATIONS.includes(o.type)));
        nonSuperfluidOperations.push(...operations.filter((o) => !SUPERFLUID_OPERATIONS.includes(o.type)));
      }

      const userActions = await buildUserActionsFromDecodedData({
        web3RpcInstance,
        safeContract: new web3RpcInstance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, address),
        networkId,
        address,
        safeTxHash,
        decodedData,
        nonce,
        transactionReceipt,
        isRejectTx,
      });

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
          const existingOperationIds = (await transactionOperationRepository.findAllBy(['id'], { transactionId: dbTx.id }, { raw: true })).map(
            (o) => o.id
          );
          if (existingOperationIds.length > 0) {
            await streamPayoutRepository.deleteByTransactionOperationId(existingOperationIds);
            await transactionOperationRepository.deleteByTransactionId(dbTx.id);
          }
          if (nonSuperfluidOperations.length > 0) {
            await transactionOperationRepository.bulkCreate(nonSuperfluidOperations);
          }
          if (superfluidOperations.length > 0) {
            await transactionOperationRepository.bulkCreateWithStream(superfluidOperations);
          }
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
      executionStatus,
      transactionReceipt,
      subTransactionId,
      safeTxHash,
      decodedData,
      nonce,
      isRejectTx,
    }) => {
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

      const logOperations = await logDecodingService.getTransactionOperations({
        networkId,
        address,
        logs: getTransactionLogs({ address, transactionReceipt, subTransactionId }),
        blockTimestamp: block.timestamp,
      });
      const traceOperations = await traceDecodingService.getTransactionOperations({
        networkId,
        address,
        transactionReceipt,
        blockTimestamp: block.timestamp,
      });
      const transactionOperations = sortBy([...logOperations, ...traceOperations], 'transactionOperationId');

      const userActions = await buildUserActionsFromDecodedData({
        web3RpcInstance,
        safeContract: new web3RpcInstance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, address),
        networkId,
        address,
        safeTxHash,
        decodedData,
        nonce,
        transactionReceipt,
        isRejectTx,
      });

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
              [APPROVE]: {
                nonce,
                contractTransactionHash: safeTxHash,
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

    function decodeMultiSendOperations(multiSendData) {
      if (_.startsWith(multiSendData, '0x')) {
        multiSendData = multiSendData.slice(2);
      }
      let offset = 0;
      const result = [];

      while (offset < multiSendData.length) {
        // Skip operation byte
        offset += 2; // 1 byte = 2 characters in hex string

        // Extract 'to' address (20 bytes = 40 characters)
        const to = `0x${multiSendData.slice(offset, offset + 40)}`;
        offset += 40;

        // Extract 'value' (32 bytes = 64 characters)
        const value = `0x${multiSendData.slice(offset, offset + 64)}`;
        offset += 64;

        // Extract data length (32 bytes = 64 characters)
        const dataLengthHex = `0x${multiSendData.slice(offset, offset + 64)}`;
        const dataLength = parseInt(dataLengthHex, 16);
        offset += 64;

        // Extract data (based on the length we just read)
        const data = `0x${multiSendData.slice(offset, offset + dataLength * 2)}`;
        offset += dataLength * 2;

        // Push the transaction to the array
        result.push({
          to,
          value,
          data,
        });
      }

      return result;
    }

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
      };
    };

    const getDecodedData = ({ networkId, address, subTransactionId, transactionReceipt, transaction }) => {
      switch (transactionReceipt.to.toLowerCase()) {
        case address: {
          return decodeExecTransactionData(transaction.input);
        }
        case gnosisAssets.latest.multiSendCallOnlyV130.networkAddresses[networkId]?.toLowerCase(): {
          const decodedMultisendData = abiDecoder.decodeMethod(transaction.input);
          const operations = decodeMultiSendOperations(decodedMultisendData.params[0].value);
          const operation = operations.filter((e) => e.to.toLowerCase() === address)[subTransactionId];
          return decodeExecTransactionData(operation.data);
        }
        default: {
          return null;
        }
      }
    };

    const deleteTransactions = async ({ transactionIds }) => {
      await dbTransactionHook(async () => {
        await transactionUserActionRepository.destroy({ where: { transactionId: transactionIds } });
        await transactionNotesRepository.destroy({ where: { transactionId: transactionIds } });

        const operationsIds = (await transactionOperationRepository.findAllBy(['id'], { transactionId: transactionIds }, { raw: true })).map(
          (o) => o.id
        );
        if (operationsIds.length > 0) {
          await transactionOperationMetadataRepository.destroy({ where: { transactionOperationId: operationsIds } });
        }
        await transactionOperationRepository.deleteByTransactionId(transactionIds);
        await transactionRepository.destroy({ where: { id: transactionIds } });
      })();
    };

    const processDbTxs = async ({
      networkId,
      address,
      dbTxs,
      decodedData,
      nonce,
      executionStatus,
      safeTxHash,
      transactionReceipt,
      subTransactionId,
      isRejectTx,
    }) => {
      const dbTxsWithHash = dbTxs.filter((tx) => !!tx.transactionHash);
      const dbTxsWithoutHash = dbTxs.filter((tx) => !tx.transactionHash);

      // if zapper we have to delete the matched txn irrespective of the origin
      // if origin is not zapper and we dont have a txn with hash and subTransactionId
      const zapperDbTx = dbTxsWithHash.find((e) => e.origin === constants.TRANSACTION.ORIGIN.ZAPPER);
      const exactDbTx = dbTxsWithHash.find((e) => e.subTransactionId === subTransactionId);

      const matchedTxs = isRejectTx
        ? dbTxsWithoutHash.filter((tx) => tx.metadata?.input?.REJECT?.contractTransactionHash?.toLowerCase() === safeTxHash)
        : dbTxsWithoutHash.filter((tx) => tx.metadata?.input?.APPROVE?.contractTransactionHash?.toLowerCase() === safeTxHash);

      const transactionFound = !!zapperDbTx || !!exactDbTx || matchedTxs.length > 0;

      if (exactDbTx) {
        await updateTransaction({
          networkId,
          address,
          dbTx: exactDbTx,
          safeTxHash,
          decodedData,
          nonce,
          executionStatus,
          transactionReceipt,
          subTransactionId,
          isRejectTx,
        });
      } else if (matchedTxs.length > 0) {
        if (!!zapperDbTx || !!exactDbTx) {
          await deleteTransactions({ transactionIds: matchedTxs.map((tx) => tx.id) });
        } else {
          const matchedTx = matchedTxs.find((tx) => tx.origin === constants.TRANSACTION.ORIGIN.COINSHIFT_CORE) ?? matchedTxs[0];
          await updateTransaction({
            networkId,
            address,
            dbTx: matchedTx,
            safeTxHash,
            decodedData,
            nonce,
            executionStatus,
            transactionReceipt,
            subTransactionId,
            isRejectTx,
          });

          const remainingMatchedTxs = matchedTxs.filter((tx) => tx.id !== matchedTx.id);
          if (remainingMatchedTxs.length > 0) {
            await deleteTransactions({ transactionIds: remainingMatchedTxs.map((tx) => tx.id) });
          }
        }
      }

      const matchedTxIds = matchedTxs.map((tx) => tx.id);
      const unmatchedTxs = dbTxsWithoutHash.filter((tx) => !matchedTxIds.includes(tx.id));
      if (unmatchedTxs.length > 0) {
        await updateTransactions({
          dbTxs: unmatchedTxs,
          executionStatus: constants.TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
        });
      }

      return {
        transactionFound,
      };
    };

    const process = async ({ accountId, networkId, address, safeTxHash, txHash }) => {
      try {
        address = address.toLowerCase();
        safeTxHash = safeTxHash.toLowerCase();
        txHash = txHash.toLowerCase();

        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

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
          address,
          topics: [GNOSIS_EXECUTION_TOPICS],
        });

        const safeContract = new web3RpcInstance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, address);
        const blockNonce = await safeContract.methods.nonce().call({}, blockNumber);

        const nonce =
          blockNonce -
          blockLogs.length +
          _.findIndex(blockLogs, (log) => safeTxHash === (log.topics[1] ? log.topics[1] : log.data.slice(0, 66)).toLowerCase());

        const safeExecutionLog = safeLogs.find((log) => safeTxHash === (log.topics[1] ? log.topics[1] : log.data.slice(0, 66)).toLowerCase());

        if (!safeExecutionLog) {
          // to handle incorrect safeTxHash mapping for txHash
          return;
        }

        const subTransactionId = _.findIndex(safeLogs, (log) => safeTxHash === (log.topics[1] ? log.topics[1] : log.data.slice(0, 66)).toLowerCase());

        const isFailedTx = safeExecutionLog.topics[0] === constants.gnosis.EXECUTION_FAILURE_TOPIC;

        const decodedData = getDecodedData({ networkId, address, subTransactionId, transactionReceipt, transaction });
        if (decodedData === null) {
          return;
        }

        const isRejectTx = gnosisUtils.isRejectTx({
          data: decodedData.data,
          value: decodedData.value,
        });

        const dbTxs = _.uniqBy(
          (
            await Promise.all([
              transactionRepository.getTransactionsByAccountIdNonce({ accountId, nonce }),
              transactionRepository.findAllBy(undefined, { accountId, transactionHash: txHash }, { raw: true }),
            ])
          ).flat(1),
          (e) => e.id
        );

        if (isFailedTx) {
          let transactionFound = false;
          if (dbTxs.length > 0) {
            const processDbTxnsResponse = await processDbTxs({
              networkId,
              address,
              dbTxs,
              decodedData,
              nonce,
              executionStatus: constants.TRANSACTION.EXECUTION_STATUS.FAILED,
              safeTxHash,
              transactionReceipt,
              subTransactionId,
              isRejectTx,
            });

            transactionFound = processDbTxnsResponse.transactionFound;
          }
          if (!transactionFound) {
            await createTransaction({
              accountId,
              networkId,
              address,
              executionStatus: constants.TRANSACTION.EXECUTION_STATUS.FAILED,
              transactionReceipt,
              subTransactionId,
              safeTxHash,
              decodedData,
              nonce,
              isRejectTx,
            });
          }
        } else if (isRejectTx) {
          if (dbTxs.length > 0) {
            await processDbTxs({
              networkId,
              address,
              dbTxs,
              decodedData,
              nonce,
              executionStatus: constants.TRANSACTION.EXECUTION_STATUS.REJECTED,
              safeTxHash,
              transactionReceipt,
              subTransactionId,
              isRejectTx,
            });
          }
        } else {
          let transactionFound = false;
          if (dbTxs.length > 0) {
            const processDbTxnsResponse = await processDbTxs({
              networkId,
              address,
              dbTxs,
              decodedData,
              nonce,
              executionStatus: constants.TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
              safeTxHash,
              transactionReceipt,
              subTransactionId,
              isRejectTx,
            });

            transactionFound = processDbTxnsResponse.transactionFound;
          }

          if (!transactionFound) {
            await createTransaction({
              accountId,
              networkId,
              address,
              executionStatus: constants.TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
              transactionReceipt,
              subTransactionId,
              safeTxHash,
              decodedData,
              nonce,
              isRejectTx,
            });
          }
        }
      } catch (error) {
        logger.error(error);
        throw error;
      }
    };

    return {
      process,
    };
  }
);
