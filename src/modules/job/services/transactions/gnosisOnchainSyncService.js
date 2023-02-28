const { define } = require('src/containerHelper');
const _ = require('lodash');
const abiDecoder = require('abi-decoder');
const EthDater = require('ethereum-block-by-date');

module.exports = define(
  'gnosisOnchainSyncService',
  ({
    logger,
    sequelize: { sequelize },
    constants: {
      gnosis: { EXECUTION_SUCCESS_TOPIC, EXECUTION_FAILURE_TOPIC },
      TRANSACTION: {
        USER_ACTION_STATUS: { APPROVE, REJECT },
        EXECUTION_STATUS: { CREATED, NOT_EXECUTABLE, REJECTED, SUCCESSFUL, FAILED, SUBMITTED },
      },
      TAG_TYPES,
    },
    web3,
    gnosisAssets: {
      latest: {
        gnosisSafe: { abi: gnosisSafeAbi },
        multiSendCallOnlyV130: { abi: multiSendCallOnlyAbi },
      },
    },
    gnosisUtils,
    config,
    transactionRepository,
    entityTaggingRepository,
    transactionNotesRepository,
    transactionOperationRepository,
    transactionUserActionRepository,
    transactionDecorator: { transaction: databaseTransaction },
    lock,
    date,
    userService,
  }) => {
    abiDecoder.addABI(gnosisSafeAbi);
    abiDecoder.addABI(multiSendCallOnlyAbi);

    const GNOSIS_EXECUTION_TOPICS = [[EXECUTION_SUCCESS_TOPIC, EXECUTION_FAILURE_TOPIC]];

    const _getInputData = async () => {
      const currentTimestamp = new Date().getTime();
      const oneDayAgoTimestamp = date
        .timestampToMomentDate(Math.floor((currentTimestamp - 24 * 60 * 60 * 1000) / 1000))
        .format('YYYY-MM-DD HH:mm:ss');
      const query = `SELECT account.account_address AS accountAddress, account.network_id AS networkId, account.id AS accountId, transaction.id AS transactionId, transaction.metadata AS metadata, transaction.created_at as createdAt FROM transaction JOIN account ON transaction.account_id = account.id WHERE transaction.execution_status in ('${CREATED}', '${NOT_EXECUTABLE}', '${SUBMITTED}') AND account.is_active = 1 AND transaction.created_at >= '${oneDayAgoTimestamp}';`;
      return sequelize.query(query, { type: sequelize.QueryTypes.SELECT });
    };

    const _getOldestTimestampToSync = ({ transactions, currentTimestamp }) =>
      transactions.reduce((min, { createdAt }) => Math.min(min, createdAt.getTime()), currentTimestamp);

    const _getNetworkIdWeb3Map = ({ transactions }) => {
      const networkIdWeb3Map = {};

      transactions.forEach(({ networkId }) => {
        if (!networkIdWeb3Map[networkId]) {
          networkIdWeb3Map[networkId] = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        }
      });

      return networkIdWeb3Map;
    };

    const _getBlockRangeForNetwork = (networkId) => {
      switch (`${networkId}`) {
        case '56':
          return 3000;
        case '43114':
          return 3000;
        default:
          // TODO: increase this based on node provider used
          return 3000;
      }
    };

    const _generateBlockRangesToFetchLogs = ({ startBlock, endBlock, networkId }) => {
      const blockRange = _getBlockRangeForNetwork(networkId);

      const result = [];

      const chunks = Math.ceil((endBlock - startBlock) / blockRange);

      for (let i = 0; i < chunks; i++) {
        const localStartBlock = startBlock + i * blockRange;
        const localEndBlock = Math.min(localStartBlock + blockRange - 1, endBlock);
        result.push({
          startBlock: localStartBlock,
          endBlock: localEndBlock,
        });
      }

      return result;
    };

    const _getNetworkPastLogs = async ({ networkWeb3, networkStartBlock, networkIdEndBlock, networkTransactions }) => {
      const networkIds = Object.keys(networkTransactions);

      const result = {};

      for (const networkId of networkIds) {
        result[networkId] = [];

        const web3Instance = networkWeb3[networkId];
        const startBlock = networkStartBlock[networkId];
        const endBlock = networkIdEndBlock[networkId];
        const addresses = _.uniq(networkTransactions[networkId].map(({ accountAddress }) => accountAddress));

        const addressChunks = _.chunk(addresses, 100);

        const blockRanges = _generateBlockRangesToFetchLogs({ startBlock, endBlock, networkId });

        for (const addressChunk of addressChunks) {
          // can we lower RPC calls by fetching logs for all addresses in one call?
          for (const blockRange of blockRanges) {
            try {
              const logs = await web3Instance.eth.getPastLogs({
                fromBlock: blockRange.startBlock,
                toBlock: blockRange.endBlock,
                address: addressChunk,
                topics: GNOSIS_EXECUTION_TOPICS,
              });

              logger.info(
                `Fetched ${logs.length} logs for networkId: ${networkId}, startBlock: ${blockRange.startBlock}, endBlock: ${blockRange.endBlock}`
              );

              const nonRemovedLogs = logs.filter((log) => !log.removed);
              result[networkId] = result[networkId].concat(nonRemovedLogs);
            } catch (error) {
              logger.error(
                `Error while fetching logs for networkId: ${networkId}, addressChunk: ${addressChunk}, startBlock: ${blockRange.startBlock}, endBlock: ${blockRange.endBlock} with error: ${error}`
              );
            }
          }
        }
      }

      return result;
    };

    const _getNetworkBlocks = async ({ networkLogs }) => {
      const networkIds = Object.keys(networkLogs);

      const result = {};

      for (const networkId of networkIds) {
        const logs = networkLogs[networkId];
        const blockNumbers = _.uniq(logs.map(({ blockNumber }) => blockNumber));
        const fetchBlocksResponse = await web3.fetchBlocks({ blockNumbers, networkId, fetchTransactions: true });
        result[networkId] = fetchBlocksResponse.filter(({ success }) => success).map(({ block }) => block);
      }

      return result;
    };

    const _getNetworkBlocksAtTimestamp = async ({ networkWeb3, timestamp }) => {
      const networkIdOldestBlockMap = {};

      const networkIds = Object.keys(networkWeb3);

      const requests = networkIds.map((networkId) => {
        const web3Instance = networkWeb3[networkId];
        const ethDater = new EthDater(web3Instance);
        return ethDater.getDate(timestamp, false);
      });

      const results = await Promise.allSettled(requests);

      networkIds.forEach((networkId, index) => {
        const { status, value, reason } = results[index];
        if (status === 'fulfilled') {
          networkIdOldestBlockMap[networkId] = value.block;
        } else {
          logger.error(`Error while getting block for networkId ${networkId} at timestamp ${timestamp} with error: ${reason}`);
        }
      });

      return networkIdOldestBlockMap;
    };

    const _splitBatchTransactions = ({ multiSendData, accountAddress }) => {
      let i = 0;
      const result = [];

      multiSendData = multiSendData.slice(2);

      while (i < multiSendData.length) {
        const to = web3.toCheckSum(`0x${multiSendData.slice(i + 2, i + 42)}`);
        const value = multiSendData.slice(i + 42, i + 106);
        const dataLength = Number(`0x${multiSendData.slice(i + 106, i + 170)}`) * 2;
        const data = `0x${multiSendData.slice(i + 170, i + 170 + dataLength)}`;
        i = i + 170 + dataLength;

        result.push({ to, value, input: data });
      }

      return result.filter((txn) => txn.to === accountAddress);
    };

    const _decodeBatchTransaction = ({ logs, transaction, address, transactionHash, blockNumber, gasUsed, executedAt }) => {
      const encodedBatchTxns = abiDecoder.decodeMethod(transaction.input);

      if (!encodedBatchTxns || encodedBatchTxns.name !== 'multiSend') {
        return [];
      }

      const result = [];

      const internalTxns = _splitBatchTransactions({ multiSendData: encodedBatchTxns.params[0].value, accountAddress: address });

      internalTxns.forEach((txn) => {
        const { to, value, input } = txn;
        result.push({
          transaction: {
            hash: transactionHash,
            to,
            value,
            input,
          },
          receipt: {
            transactionHash,
            blockNumber,
            status: true, // if we received a log and it's saved on chain, it means the transaction was successful
            logs: [],
            gasUsed,
            executedAt,
          },
        });
      });

      logs
        .filter((log) => log.address === address)
        .filter((log) => GNOSIS_EXECUTION_TOPICS[0].includes(log.topics[0]))
        .forEach((log, index) => {
          result[index].receipt.logs.push(log);
        });

      return result.filter((txn) => txn.transaction.to === address);
    };

    const _getExecTransactionData = async ({ txnInput, nonce, networkWeb3, networkId, address }) => {
      const decodedData = abiDecoder.decodeMethod(txnInput);

      if (!decodedData.name === 'execTransaction') {
        return {
          success: false,
        };
      }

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

      const safeContract = new networkWeb3[networkId].eth.Contract(gnosisSafeAbi, address);

      const contractTransactionHash = await safeContract.methods
        .getTransactionHash(to, value || '0x', data || '0x', operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver, nonce)
        .call();

      // const decodedSignatures = signatures.slice(2).match(/.{1,130}/g)
      //   .map((signature) => ({
      //     signingAddress: web3.web3.eth.accounts.recover(contractTransactionHash, `0x${signature}`),
      //     signature,
      //   }));
      const decodedSignatures = [];

      return {
        success: true,
        data: {
          to,
          value: value || '0',
          data: data || '0x',
          operation,
          safeTxGas,
          baseGas,
          gasPrice,
          gasToken,
          refundReceiver,
          signatures,
        },
        contractTransactionHash,
        decodedSignatures,
      };
    };

    const _getNetworkTransactionReceipts = async ({ networkLogs }) => {
      const networkIds = Object.keys(networkLogs);

      const fetchTransactionReceiptsRequests = [];

      networkIds.forEach((networkId) => {
        const logs = networkLogs[networkId];

        _.uniq(logs.map(({ transactionHash }) => transactionHash)).forEach((transactionHash) => {
          fetchTransactionReceiptsRequests.push({ networkId, transactionHash });
        });
      });

      const networkTransactionReceipts = await web3.fetchTransactionReceipts(fetchTransactionReceiptsRequests);

      const result = {};
      networkIds.forEach((networkId) => {
        result[networkId] = {};
      });

      networkTransactionReceipts.forEach(({ networkId, transactionHash, success, receipt }) => {
        if (!success) return;
        result[networkId][transactionHash] = receipt;
      });

      return result;
    };

    const _getNetworkAccountBlockNonce = async ({ networkLogs, networkWeb3 }) => {
      const dedupRequest = new Set();

      const requests = [];

      Object.entries(networkLogs).forEach(([networkId, logs]) => {
        logs
          .filter(({ blockNumber, address }) => !dedupRequest.has(`${networkId}-${blockNumber}-${address}`))
          .forEach(({ blockNumber, address }) => {
            dedupRequest.add(`${networkId}-${blockNumber}-${address}`);
            requests.push({ networkId, address, blockNumber });
          });
      });

      // response: [{ safeAddress, networkId, blockNumber, nonce }]
      const response = await gnosisUtils.getSafesNonceAtBlock({ requests, networkWeb3 });

      const result = {};

      response.forEach(({ safeAddress, networkId, blockNumber, nonce }) => {
        if (!result[networkId]) result[networkId] = {};
        if (!result[networkId][safeAddress]) result[networkId][safeAddress] = {};
        result[networkId][safeAddress][blockNumber] = nonce;
      });

      return result;
    };

    // create a mapping of account transaction details at a nonce
    const _getNetworkAccountBlockNonceTxnDetails = ({ networkLogs, networkBlocks, networkTransactionReceipts, networkAccountBlockNonce }) => {
      const networkIds = Object.keys(networkLogs);

      const result = {};

      for (const networkId of networkIds) {
        const logs = networkLogs[networkId];
        const blocks = networkBlocks[networkId];

        const addressBlockTransactionLogs = {};

        const sortedLogs = _.sortBy(logs, ['blockNumber', 'transactionIndex', 'logIndex']);

        sortedLogs.forEach((log) => {
          const { blockNumber, address, transactionHash } = log;
          if (!addressBlockTransactionLogs[address]) addressBlockTransactionLogs[address] = {};
          if (!addressBlockTransactionLogs[address][blockNumber]) addressBlockTransactionLogs[address][blockNumber] = {};
          if (!addressBlockTransactionLogs[address][blockNumber][transactionHash])
            addressBlockTransactionLogs[address][blockNumber][transactionHash] = [];
          addressBlockTransactionLogs[address][blockNumber][transactionHash].push(log);
        });

        for (const [address, blockTransactionLogs] of Object.entries(addressBlockTransactionLogs)) {
          // eslint-disable-next-line prefer-const
          for (let [blockNumber, transactionHashLogs] of Object.entries(blockTransactionLogs)) {
            blockNumber = parseInt(blockNumber, 10);
            const block = blocks.find(({ number }) => number === blockNumber);
            const nonceAfterBlock = networkAccountBlockNonce[networkId][address][blockNumber];

            for (const [transactionHash, transactionLogs] of Object.entries(transactionHashLogs)) {
              const transaction = block.transactions.find(({ hash }) => hash === transactionHash);
              const gasUsed = networkTransactionReceipts[networkId][transactionHash]?.gasUsed || 0;
              const executedAt = block.timestamp;

              let internalTxns;

              if (transactionLogs.length > 1) {
                internalTxns = _decodeBatchTransaction({
                  logs: transactionLogs,
                  transaction,
                  address,
                  transactionHash,
                  blockNumber,
                  gasUsed,
                  executedAt,
                });

                // txns are ordered from oldest to newest, we need to reverse it to match the nonce order
                internalTxns = _.reverse(internalTxns);
              } else {
                internalTxns = [
                  {
                    transaction,
                    receipt: {
                      transactionHash,
                      blockNumber,
                      status: true, // if we received a log and it's saved on chain, it means the transaction was successful
                      logs: transactionLogs,
                      gasUsed,
                      executedAt,
                    },
                  },
                ];
              }

              let currentNonce = nonceAfterBlock - 1;
              let subTransactionId = internalTxns.length - 1;

              for (let i = 0; i < internalTxns.length; i++) {
                if (!result[networkId]) result[networkId] = {};
                if (!result[networkId][address]) result[networkId][address] = {};
                result[networkId][address][currentNonce] = {
                  transactionHash,
                  transaction: internalTxns[i].transaction,
                  receipt: internalTxns[i].receipt,
                  subTransactionId,
                };
                currentNonce--;
                subTransactionId--;
              }
            }
          }
        }
      }

      return result;
    };

    const _getDbAddressNonceTxnDetails = ({ transactions }) => {
      const result = {};

      transactions.forEach((transaction) => {
        const {
          transactionId,
          accountId,
          networkId,
          accountAddress,
          metadata: {
            input: {
              [APPROVE]: { nonce, contractTransactionHash: approveHash },
              [REJECT]: { contractTransactionHash: rejectHash },
            },
          },
        } = transaction;

        if (!result[networkId]) result[networkId] = {};
        if (!result[networkId][accountAddress]) result[networkId][accountAddress] = {};

        result[networkId][accountAddress][nonce] = {
          transactionId,
          accountId,
          approveHash,
          rejectHash,
        };
      });

      return result;
    };

    const _copyTagsFromConflictedToReconciledTransaction = async ({ transactionId, conflictingTransaction }) => {
      const conflictingTransactionTags = await entityTaggingRepository.findAllBy(['tagId'], {
        isActive: true,
        entityType: TAG_TYPES.TRANSACTION,
        entityId: conflictingTransaction.id,
      });

      await Promise.all(
        conflictingTransactionTags.map(({ tagId }) =>
          entityTaggingRepository.create({
            entityType: TAG_TYPES.TRANSACTION,
            entityId: transactionId,
            tagId,
            isActive: true,
          })
        )
      );
    };

    /**
     * Append notes from the conflicting transaction to the reconciled transaction or create a new note if it doesn't exist
     * @param transactionId: string
     * @param conflictingTransaction: Transaction
     * @return {Promise<void>}
     * @private
     */
    const _copyNotesFromConflictedToReconciledTransaction = async ({ transactionId, conflictingTransaction }) => {
      const conflictingTransactionNotes = await transactionNotesRepository.findAllBy(['organisationId', 'notes'], {
        transactionId: conflictingTransaction.id,
      });

      const transactionNotes = await transactionNotesRepository.findAllBy(['id', 'organisationId', 'notes'], {
        transactionId,
      });

      const transactionNotePromises = [];

      _.intersectionBy(transactionNotes, conflictingTransactionNotes, 'organisationId').forEach(({ id, organisationId: _organisationId, notes }) => {
        const conflictingTransactionNote = conflictingTransactionNotes.find(({ organisationId }) => organisationId === _organisationId);
        transactionNotePromises.push(transactionNotesRepository.update({ notes: `${notes} | ${conflictingTransactionNote.note}` }, { id }));
      });

      _.differenceBy(conflictingTransactionNotes, transactionNotes, 'organisationId').forEach(({ _organisationId, notes }) => {
        transactionNotePromises.push(
          transactionNotesRepository.create({
            notes,
            transactionId,
            organisationId: _organisationId,
          })
        );
      });

      await Promise.all(transactionNotePromises);
    };

    const _repairTransactions = async ({ failedTransactions }) => {
      if (!failedTransactions.length) return;

      logger.info(`Attempting repair for ${failedTransactions.length} transactions`);

      const repairPromises = failedTransactions.map(
        async ({ executionStatus, executedAt, transactionHash, subTransactionId, accountId, transactionId }) => {
          const conflictingTransaction = await transactionRepository.findBy(['id'], {
            transactionHash,
            subTransactionId,
            accountId,
            origin: 'ZAPPER',
          });

          if (!conflictingTransaction) {
            logger.error(`No conflicting transaction found for ${transactionHash} - ${subTransactionId} - ${accountId}, but it should exist`);
            return Promise.resolve();
          }

          return databaseTransaction(async () => {
            try {
              // copy tags from zapper transaction to reconciled transaction
              await _copyTagsFromConflictedToReconciledTransaction({ transactionId, conflictingTransaction });

              // appending notes from zapper transaction to reconciled transaction or create a new note if it doesn't exist
              await _copyNotesFromConflictedToReconciledTransaction({ transactionId, conflictingTransaction });

              // delete tags
              await entityTaggingRepository.destroy({ where: { entityType: TAG_TYPES.TRANSACTION, entityId: conflictingTransaction.id } });

              // delete notes
              await transactionNotesRepository.destroy({ where: { transactionId: conflictingTransaction.id } });

              // delete zapper transaction operation
              await transactionOperationRepository.deleteByTransactionId(conflictingTransaction.id);

              // delete zapper transaction user action
              await transactionUserActionRepository.destroy({ where: { transactionId: conflictingTransaction.id } });

              // delete zapper transaction
              await transactionRepository.destroy({ where: { id: conflictingTransaction.id } });

              // update the reconciled transaction
              await transactionRepository.update(
                {
                  executionStatus,
                  executedAt,
                  transactionHash,
                  subTransactionId,
                },
                transactionId
              );
            } catch (error) {
              logger.error(
                `Failed to repair transaction ${transactionId} - ${transactionHash} - ${subTransactionId} - ${accountId} with error: ${error}`
              );
              console.error(error);
              throw error;
            }
          })();
        }
      );

      await Promise.allSettled(repairPromises);
    };

    // const _getUserSignatures = async ({ decodedSignatures }) => {
    //   const signingAddresses = decodedSignatures.map(({ signingAddress }) => signingAddress);
    //
    //   const users = await Promise.all(signingAddresses.map((walletAddress) => userService.findOrCreateUser({ walletAddress })));
    //
    //   return decodedSignatures.map(({signature, signingAddress}) => {
    //     const user = users.find(({walletAddress}) => walletAddress === signingAddress);
    //     return {signature, userId: user.id, signingAddress };
    //   });
    // }

    const _syncPastTransactions = async ({ transactions }) => {
      const jobLock = await lock.constructRedisLock({
        retryCount: 0,
      });

      try {
        await lock.lockResource(jobLock, 'on-chain-sync-lock', 120000);
      } catch (error) {
        logger.error(`Failed to acquire lock for on-chain-sync-lock`);
        return;
      }

      logger.info(`Reconciling ${transactions.length} transactions using on chain sync service`);

      transactions.forEach((transaction) => {
        transaction.accountAddress = web3.toCheckSum(transaction.accountAddress);
      });

      const currentTimestamp = Date.now();
      const oldestTimestamp = _getOldestTimestampToSync({ transactions, currentTimestamp });

      const networkWeb3 = _getNetworkIdWeb3Map({ transactions });

      const [networkStartBlock, networkIdEndBlock] = await Promise.all([
        _getNetworkBlocksAtTimestamp({ networkWeb3, timestamp: oldestTimestamp }),
        _getNetworkBlocksAtTimestamp({ networkWeb3, timestamp: currentTimestamp }),
      ]);

      const networksWithBlockRange = _.intersection(Object.keys(networkStartBlock), Object.keys(networkIdEndBlock)).map((networkId) =>
        parseInt(networkId, 10)
      );

      const unprocessableTransactionIds = transactions
        .filter(({ networkId }) => !networksWithBlockRange.includes(networkId))
        .map(({ transactionId }) => transactionId);
      if (unprocessableTransactionIds.length > 0) {
        logger.error(`Transactions ${unprocessableTransactionIds} cannot be processed as they do not have a valid block range`);
      }

      // filtering out transactions which do not have a valid block range
      transactions = transactions.filter(({ networkId }) => networksWithBlockRange.includes(networkId));

      const networkTransactions = _.groupBy(transactions, 'networkId');

      // using getPastLogs to identify the transaction hashes that resulted in ExecutionSuccess and ExecutionFailure events
      const networkLogs = await _getNetworkPastLogs({
        networkWeb3,
        networkStartBlock,
        networkIdEndBlock,
        networkTransactions,
      });

      const networkBlocks = await _getNetworkBlocks({ networkLogs });

      // only those logs which have blocks can be processed further, others are filtered out
      Object.entries(networkLogs).forEach(([networkId, logs]) => {
        const blocks = networkBlocks[networkId];
        const blockNumbers = blocks.map(({ number }) => number);
        const logsWithBlocks = logs.filter(({ blockNumber }) => blockNumbers.includes(blockNumber));
        networkLogs[networkId] = _.sortBy(logsWithBlocks, ['blockNumber', 'transactionIndex', 'logIndex']);
      });

      // @type: { "1": { "hash1": <receipt object>, ... }, ... }
      // This is optional, as this will be used to generate the gas fee used and I think we should be okay without it
      const networkTransactionReceipts = await _getNetworkTransactionReceipts({ networkLogs });

      // @type: { "1": { "account1": { "block1": "nonce1", ... }, ... }, ... }
      const networkAccountBlockNonce = await _getNetworkAccountBlockNonce({ networkLogs, networkWeb3 });

      const networkAccountBlockNonceTxnDetails = _getNetworkAccountBlockNonceTxnDetails({
        networkLogs,
        networkBlocks,
        networkTransactionReceipts,
        networkAccountBlockNonce,
      });

      const updates = [];
      const signatureUpdates = [];
      // TODO: add insert
      const networkTransactionHashCount = {};

      const dbAddressNonceTxnDetails = _getDbAddressNonceTxnDetails({ transactions });

      for (const [networkId, accountBlockNonceTxnDetails] of Object.entries(networkAccountBlockNonceTxnDetails)) {
        networkTransactionHashCount[networkId] = {};

        for (const [address, blockNonceTxnDetails] of Object.entries(accountBlockNonceTxnDetails)) {
          for (const [nonce, txnDetails] of Object.entries(blockNonceTxnDetails)) {
            const { transaction: blockchainTxn, receipt: txnReceipt, subTransactionId } = txnDetails;

            const execTransactionData = await _getExecTransactionData({
              txnInput: blockchainTxn.input,
              nonce,
              networkWeb3,
              address,
              networkId,
            });

            if (!execTransactionData.success) {
              continue;
            }

            // const userSignatures = await _getUserSignatures({ decodedSignatures: execTransactionData.decodedSignatures });

            const dbTransaction = dbAddressNonceTxnDetails[networkId]?.[address]?.[nonce];

            if (!dbTransaction) {
              // TODO: insert transaction if not present in the database since
            } else {
              const { transactionId, approveHash, rejectHash, accountId } = dbTransaction;
              const transactionHash = blockchainTxn.hash;
              const { executedAt } = txnReceipt;

              // check reject case
              if (execTransactionData.contractTransactionHash === rejectHash) {
                // signatureUpdates.push({ transactionId, userSignatures, status: REJECTED });
                updates.push({ transactionId, status: REJECTED, transactionHash, subTransactionId, executedAt, accountId });
              } else if (execTransactionData.contractTransactionHash === approveHash) {
                if (txnReceipt.status === false) {
                  // signatureUpdates.push({ transactionId, userSignatures, status: FAILED });
                  updates.push({ transactionId, status: FAILED, transactionHash, subTransactionId, executedAt, accountId });
                } else if ((txnReceipt?.logs || []).some(({ topics }) => topics[0] === EXECUTION_SUCCESS_TOPIC)) {
                  // signatureUpdates.push({ transactionId, userSignatures, status: SUCCESSFUL });
                  updates.push({ transactionId, status: SUCCESSFUL, transactionHash, subTransactionId, executedAt, accountId });
                } else {
                  // signatureUpdates.push({ transactionId, userSignatures, status: FAILED });
                  updates.push({ transactionId, status: FAILED, transactionHash, subTransactionId, executedAt, accountId });
                }
              } else {
                updates.push({ transactionId, status: NOT_EXECUTABLE, transactionHash: null, executedAt: null, accountId });
              }
            }
          }
        }
      }

      const updatePromises = updates.map(({ transactionId, transactionHash, subTransactionId, accountId, status, executedAt }) =>
        transactionRepository.update(
          {
            executionStatus: status,
            executedAt: new Date(executedAt * 1000),
            transactionHash,
            subTransactionId,
            accountId,
          },
          transactionId
        )
      );

      // const signatureUpdatesPromises = signatureUpdates.map(async ({ transactionId, userSignatures, status }) => {
      //   const signatureChanges = userSignatures.map(({ userId, signature, signingAddress }) => {
      //     return {
      //       transactionId,
      //       userId,
      //       action: status === REJECTED ? REJECT : APPROVE,
      //       signingAddress,
      //       signature,
      //     }
      //   })
      //   return transactionUserActionRepository.bulkCreate(signatureChanges);
      // });
      //
      // const signatureUpdatePromises = await Promise.allSettled(signatureUpdatesPromises);

      const updateResponse = await Promise.allSettled(updatePromises);

      const failedUpdates = updateResponse.filter(({ status }) => status !== 'fulfilled');

      logger.info(`Reconciled ${updatePromises.length - failedUpdates.length} transactions successfully`);

      logger.info(`Failed to reconcile ${JSON.stringify(failedUpdates)} transactions`);

      const failedTransactions = updateResponse
        .filter(({ status }) => status !== 'fulfilled')
        .map(
          ({
            reason: {
              original: {
                parameters: [executionStatus, executedAt, transactionHash, subTransactionId, accountId, transactionId],
              },
            },
          }) => ({
            executionStatus,
            executedAt,
            transactionHash,
            subTransactionId,
            accountId,
            transactionId,
          })
        );

      await _repairTransactions({ failedTransactions });
    };

    const syncPastTransactions = async () => {
      const transactions = await _getInputData();

      if (transactions.length === 0) {
        logger.info(`No transactions to reconcile using on chain sync service`);
        return;
      }

      await _syncPastTransactions({ transactions });
    };

    const syncRequiredPastTransactions = ({ transactions }) => _syncPastTransactions({ transactions });

    return {
      syncPastTransactions,
      syncRequiredPastTransactions,
    };
  }
);
