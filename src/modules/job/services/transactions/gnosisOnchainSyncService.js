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
        EXECUTION_STATUS: { CREATED, NOT_EXECUTABLE, REJECTED, SUCCESSFUL, FAILED },
      },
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
    date,
  }) => {
    abiDecoder.addABI(gnosisSafeAbi);
    abiDecoder.addABI(multiSendCallOnlyAbi);

    const GNOSIS_EXECUTION_TOPICS = [[EXECUTION_SUCCESS_TOPIC, EXECUTION_FAILURE_TOPIC]];

    const _getInputData = async () =>
      sequelize.query(
        `SELECT account.account_address AS accountAddress, account.network_id AS networkId, transaction.id AS transactionId, transaction.metadata AS metadata, transaction.created_at as createdAt FROM transaction JOIN account ON transaction.account_id = account.id WHERE transaction.execution_status = '${CREATED}' AND account.is_active = 1;`,
        { type: sequelize.QueryTypes.SELECT }
      );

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
          return 50000;
      }
    };

    const _generateBlockRangesToFetchLogs = ({ startBlock, endBlock, networkId }) => {
      // TODO: clean this up to have block range based on networkId
      const blockRange = _getBlockRangeForNetwork(networkId);

      const result = [];

      // split minBlock and maxBlock into chunks of 10000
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

      let counter = 0;

      for (const networkId of networkIds) {
        result[networkId] = [];

        const web3Instance = networkWeb3[networkId];
        const startBlock = networkStartBlock[networkId];
        const endBlock = networkIdEndBlock[networkId];
        const addresses = _.uniq(networkTransactions[networkId].map(({ accountAddress }) => accountAddress));

        const addressChunks = _.chunk(addresses, 100);

        const blockRanges = _generateBlockRangesToFetchLogs({ startBlock, endBlock, networkId });

        logger.info(
          `totalCalls: ${blockRanges.length * addressChunks.length}. blockRanges: ${blockRanges.length}, addressChunks: ${addressChunks.length}`
        );

        for (const addressChunk of addressChunks) {
          // can we lower RPC calls by fetching logs for all addresses in one call?
          for (const blockRange of blockRanges) {
            try {
              console.log(`${counter++}`);

              const logs = await web3Instance.eth.getPastLogs({
                fromBlock: blockRange.startBlock,
                toBlock: blockRange.endBlock,
                address: addressChunk,
                topics: GNOSIS_EXECUTION_TOPICS,
              });
              // const logs = [];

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
        try {
          const fetchBlocksResponse = await web3.fetchBlocks({ blockNumbers, networkId, fetchTransactions: true });
          result[networkId] = fetchBlocksResponse.filter(({ success }) => success).map(({ block }) => block);
        } catch (error) {
          logger.error(`Error while fetching blocks for networkId: ${networkId} with error: ${error}`);
        }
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
      try {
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

        // TODO: use contractTransactionHash and signatures to get signers
        const signers = [];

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
          signers,
        };
      } catch (e) {
        logger.error(`Error while decoding gnosis::execTransaction input: ${e}`);
        return {
          success: false,
        };
      }
    };

    const _generateBulkUpdateQuery = ({ updates }) => {
      const query = 'INSERT INTO `transaction` (id, transaction_hash, execution_status, executed_at) VALUES ';
      const updateQuery =
        ' ON DUPLICATE KEY UPDATE transaction_hash = VALUES(transaction_hash), execution_status = VALUES(execution_status), executed_at = VALUES(executed_at);';
      const values = [];

      updates.forEach(({ transactionId, transactionHash, status, executedAt }) => {
        values.push(`('${transactionId}', '${transactionHash}', '${status}', '${new Date(executedAt * 1000)}')`);
      });

      return query + values.join(',') + updateQuery;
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

              for (let i = 0; i < internalTxns.length; i++) {
                if (!result[networkId]) result[networkId] = {};
                if (!result[networkId][address]) result[networkId][address] = {};
                result[networkId][address][currentNonce] = {
                  transactionHash,
                  transaction: internalTxns[i].transaction,
                  receipt: internalTxns[i].receipt,
                };
                currentNonce--;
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
          approveHash,
          rejectHash,
        };
      });

      return result;
    };

    const syncAccountPastTransactions = async ({ data: transactions }) => {
      // TODO: remove this after we have checksummed addresses in the database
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
      // TODO: add insert

      const dbAddressNonceTxnDetails = _getDbAddressNonceTxnDetails({ transactions });

      for (const [networkId, accountBlockNonceTxnDetails] of Object.entries(networkAccountBlockNonceTxnDetails)) {
        for (const [address, blockNonceTxnDetails] of Object.entries(accountBlockNonceTxnDetails)) {
          for (const [nonce, txnDetails] of Object.entries(blockNonceTxnDetails)) {
            const { transaction: blockchainTxn, receipt: txnReceipt } = txnDetails;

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

            const dbTransaction = dbAddressNonceTxnDetails[networkId]?.[address]?.[nonce];

            if (!dbTransaction) {
              // TODO: insert
            } else {
              const { transactionId, approveHash, rejectHash } = dbTransaction;
              const transactionHash = blockchainTxn.hash;
              const { executedAt } = txnReceipt;

              // check reject case
              if (execTransactionData.contractTransactionHash === rejectHash) {
                updates.push({ transactionId, status: REJECTED, transactionHash, executedAt });
              } else if (execTransactionData.contractTransactionHash === approveHash) {
                if (txnReceipt.status === false) {
                  updates.push({ transactionId, status: FAILED, transactionHash, executedAt });
                } else if ((txnReceipt?.logs || []).some(({ topics }) => topics[0] === EXECUTION_SUCCESS_TOPIC)) {
                  updates.push({ transactionId, status: SUCCESSFUL, transactionHash, executedAt });
                } else {
                  updates.push({ transactionId, status: FAILED, transactionHash, executedAt });
                }
              } else {
                updates.push({ transactionId, status: NOT_EXECUTABLE, transactionHash: null, executedAt: null });
              }
            }
          }
        }
      }

      logger.info('test');
      logger.info('test');
      logger.info('test');
      logger.info('test');

      logger.info(`${JSON.stringify(updates)}`);

      // const updateQuery = _generateBulkUpdateQuery({ updates });
      // await sequelize.query(updateQuery);
    };

    const syncPastTransactions = async () => {
      // const input = await _getInputData();
      // if (input.length === 0) {
      //   return;
      // }
      // await syncAccountPastTransactions({ data: input });

      // test setup
      // let transactions = require("./databaseTransactions.json");

      let transactions = [
        {
          accountAddress: '0x6832dc0375845b652288eA87aC6a6285437D4701',
          networkId: 137,
          transactionId: '476c4047-e3c3-447f-9f7b-3c58efc5a332',
          metadata: {
            input: {
              REJECT: {
                to: '0x6832dc0375845b652288eA87aC6a6285437D4701',
                data: '0x',
                nonce: 25,
                value: 0,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0xe3f46013adda9243d436a12343cabddb7c06ed77bfc16f2e4beea488d381ab4b',
              },
              APPROVE: {
                to: '0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33',
                data: '0x',
                nonce: 25,
                value: 1e23,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0x5418da4ba08679de14f019decf15d5a43bd1deadfdf77ef82cef498afa51c3cc',
              },
            },
            rawTransaction: { to: '0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33', data: null, value: 1e23 },
          },
          createdAt: '2023-02-20 18:08:46',
        },
        {
          accountAddress: '0x6832dc0375845b652288eA87aC6a6285437D4701',
          networkId: 137,
          transactionId: '5740b351-5ba3-4f8d-acf3-45f588d1d474',
          metadata: {
            input: {
              REJECT: {
                to: '0x6832dc0375845b652288eA87aC6a6285437D4701',
                data: '0x',
                nonce: 21,
                value: 0,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0xcedc9956392291fc2cd2c088834088daecb2e3ff3bd481696ac137794e834933',
              },
              APPROVE: {
                to: '0x6832dc0375845b652288eA87aC6a6285437D4701',
                data: '0x0d582f13000000000000000000000000d804ab3355a634aebd45e1252d6208807defd5540000000000000000000000000000000000000000000000000000000000000002',
                nonce: 21,
                value: 0,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0x63dd7330df3b50b090c0656e95cd22f129f1243e74bb1643f6b821d1b7c4ee67',
              },
            },
            rawTransaction: {
              to: '0x6832dc0375845b652288eA87aC6a6285437D4701',
              data: '0x0d582f13000000000000000000000000d804ab3355a634aebd45e1252d6208807defd5540000000000000000000000000000000000000000000000000000000000000002',
              value: 0,
            },
          },
          createdAt: '2023-02-14 19:52:53',
        },
        {
          accountAddress: '0x6832dc0375845b652288eA87aC6a6285437D4701',
          networkId: 137,
          transactionId: '6597a75d-1142-4284-af4b-d8e9a478e01b',
          metadata: {
            input: {
              REJECT: {
                to: '0x6832dc0375845b652288eA87aC6a6285437D4701',
                data: '0x',
                nonce: 24,
                value: 0,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0xf44ec3bc8ba07361356d79e9acd46e4f222c611c9c01241dee5c5ba4fcc87d63',
              },
              APPROVE: {
                to: '0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33',
                data: '0x',
                nonce: 24,
                value: 1e23,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0xb11728c216202a3244a183636f3af845fcf0135f05e9d729c3002eed5c2d12a0',
              },
            },
            rawTransaction: { to: '0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33', data: null, value: 1e23 },
          },
          createdAt: '2023-02-17 16:32:16',
        },
        {
          accountAddress: '0x6832dc0375845b652288eA87aC6a6285437D4701',
          networkId: 137,
          transactionId: '67480740-35ae-4287-9ab9-869c86e54a12',
          metadata: {
            input: {
              REJECT: {
                to: '0x6832dc0375845b652288eA87aC6a6285437D4701',
                data: '0x',
                nonce: 23,
                value: 0,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0x7eec1583ae5dcdded0ceb059a1ce4bec35bc159a4f3b28f3c4bf7241314d24b3',
              },
              APPROVE: {
                to: '0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33',
                data: '0x',
                nonce: 23,
                value: 1e23,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0x3de19941b400e02b8e1fc422296efe14141d85f4628a1bdd16a8e9f2a344ad44',
              },
            },
            rawTransaction: { to: '0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33', data: null, value: 1e23 },
          },
          createdAt: '2023-02-16 10:06:35',
        },
        {
          accountAddress: '0x6832dc0375845b652288eA87aC6a6285437D4701',
          networkId: 137,
          transactionId: '7d237963-6b9f-4e92-b5c4-55833fb5c3f9',
          metadata: {
            input: {
              REJECT: {
                to: '0x6832dc0375845b652288eA87aC6a6285437D4701',
                data: '0x',
                nonce: 22,
                value: 0,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0x9c483b070b12dead20ccc9a062dbc30cf6a582f26e15642d130f1f1ae8ee3f8c',
              },
              APPROVE: {
                to: '0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33',
                data: '0x',
                nonce: 22,
                value: 5.08613849692014e22,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0x4045a108b765f5bf70b5f942b32baa0315b6de99380ab024588c407449539e0b',
              },
            },
            rawTransaction: { to: '0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33', data: null, value: 5.08613849692014e22 },
          },
          createdAt: '2023-02-14 20:02:00',
        },
        {
          accountAddress: '0x6832dc0375845b652288eA87aC6a6285437D4701',
          networkId: 137,
          transactionId: 'ced88ac1-baaa-4baf-8369-c6f5a9a7428a',
          metadata: {
            input: {
              REJECT: {
                to: '0x6832dc0375845b652288eA87aC6a6285437D4701',
                data: '0x',
                nonce: 19,
                value: 0,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0x8aff66d34b48cba64d908e402e68b589df367330da8442820ca026857e76ecd1',
              },
              APPROVE: {
                to: '0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33',
                data: '0x',
                nonce: 19,
                value: 4e22,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0xbe00a53edcd089e045fb1027a0f6dd3e72eaa4eb206cbeac731e45343486d624',
              },
            },
            rawTransaction: { to: '0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33', data: null, value: 4e22 },
          },
          createdAt: '2023-02-11 15:37:42',
        },
        {
          accountAddress: '0x6832dc0375845b652288eA87aC6a6285437D4701',
          networkId: 137,
          transactionId: 'ded272ba-b5c3-4823-81c7-b79eb0820df6',
          metadata: {
            input: {
              REJECT: {
                to: '0x6832dc0375845b652288eA87aC6a6285437D4701',
                data: '0x',
                nonce: 20,
                value: 0,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0x0a583561ceb3fab3af3bd88e1d81d0b9a636157124b980b05a2404e34df9c971',
              },
              APPROVE: {
                to: '0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33',
                data: '0x',
                nonce: 20,
                value: 5.722595e22,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0x80d8e4ad1af17448ce43ed885c79bef43bf0e90e963a2815e51796bfc8489202',
              },
            },
            rawTransaction: { to: '0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33', data: null, value: 5.722595e22 },
          },
          createdAt: '2023-02-13 19:21:54',
        },
        {
          accountAddress: '0x188c05a58D210abd83a64cfA15d8f0E91fFE861e',
          networkId: 137,
          transactionId: '7f5854e3-1764-4121-8bf7-eed18797c357',
          metadata: {
            input: {
              REJECT: {
                to: '0x188c05a58D210abd83a64cfA15d8f0E91fFE861e',
                data: '0x',
                nonce: 54,
                value: 0,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0x8650ea16d1b191ab6a3bdde1a6402b1854925bc2360366e8923a1ac1f69b60d7',
              },
              APPROVE: {
                to: '0x9467223908395bb4112d3e740574d7889ee64487',
                data: '0x',
                nonce: 54,
                value: '10000000000000000',
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x5970892478aC8987B7069819eE307D0C255528cc',
                contractTransactionHash: '0xf626110c9d510ab60539e2873bf67ed13f27906183a4840d8c56cea983642fab',
              },
            },
            decodedInput: { to: '0x9467223908395bb4112d3e740574d7889ee64487', from: null, value: '0x2386f26fc10000', rawData: '0x', networkId: 137 },
          },
          createdAt: '2023-02-21 14:19:53',
        },
        {
          accountAddress: '0x188c05a58D210abd83a64cfA15d8f0E91fFE861e',
          networkId: 137,
          transactionId: '3c48f43e-44d9-4228-8a60-844faa9dd67d',
          metadata: {
            input: {
              REJECT: {
                to: '0x188c05a58D210abd83a64cfA15d8f0E91fFE861e',
                data: '0x',
                nonce: 55,
                value: 0,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0x3b68ded3ba01fb5f0eb7007731518bdd3457f7f3ac0a7cb5903988356c6aecb4',
              },
              APPROVE: {
                to: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
                data: '0xa9059cbb0000000000000000000000009467223908395bb4112d3e740574d7889ee644870000000000000000000000000000000000000000000000000000000000002710',
                nonce: 55,
                value: 0,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x5970892478aC8987B7069819eE307D0C255528cc',
                contractTransactionHash: '0x80155d5cf0d5c938c7318b0145955ba75f54a90266c43a31b30d24d0700ef1e1',
              },
            },
            decodedInput: {
              to: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
              from: null,
              value: '0x0',
              rawData:
                '0xa9059cbb0000000000000000000000009467223908395bb4112d3e740574d7889ee644870000000000000000000000000000000000000000000000000000000000002710',
              metaInfo: {
                to: '0x9467223908395bb4112d3e740574d7889ee64487',
                type: 'ERC20_OUTGOING',
                token: {
                  name: 'USD Coin',
                  symbol: 'USDC',
                  address: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
                  decimal: 6,
                  logoUrl: 'https://assets.coingecko.com/coins/images/6319/large/USD_Coin_icon.png?1547042389',
                },
                amount: 0.01,
                contractName: 'USD Coin',
              },
              networkId: 137,
              decodedData: {
                name: 'transfer',
                params: [
                  { name: '_to', type: 'address', value: '0x9467223908395bb4112d3e740574d7889ee64487' },
                  { name: '_value', type: 'uint256', value: '10000' },
                ],
              },
              internalTransactions: null,
            },
          },
          createdAt: '2023-02-21 14:20:35',
        },
        {
          accountAddress: '0x188c05a58D210abd83a64cfA15d8f0E91fFE861e',
          networkId: 137,
          transactionId: 'e2456b7b-554d-4e34-93a7-cc7ae8b03f39',
          metadata: {
            input: {
              REJECT: {
                to: '0x188c05a58D210abd83a64cfA15d8f0E91fFE861e',
                data: '0x',
                nonce: 56,
                value: 0,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x0000000000000000000000000000000000000000',
                contractTransactionHash: '0xc03060980b5a45f1da10344b403612e8524786b99a6fb954370d7ca2d5a10bfa',
              },
              APPROVE: {
                to: '0xD6DF932A45C0f255f85145f286eA0b292B21C90B',
                data: '0xa9059cbb0000000000000000000000009467223908395bb4112d3e740574d7889ee6448700000000000000000000000000000000000000000000000000038d7ea4c68000',
                nonce: 56,
                value: 0,
                baseGas: 0,
                gasPrice: 0,
                gasToken: '0x0000000000000000000000000000000000000000',
                operation: 0,
                safeTxGas: 0,
                refundReceiver: '0x5970892478aC8987B7069819eE307D0C255528cc',
                contractTransactionHash: '0xc397893cb17004bc9088393d8b6850cc5f241768396c5dd30015d8c532e94a4c',
              },
            },
            decodedInput: {
              to: '0xD6DF932A45C0f255f85145f286eA0b292B21C90B',
              from: null,
              value: '0x0',
              rawData:
                '0xa9059cbb0000000000000000000000009467223908395bb4112d3e740574d7889ee6448700000000000000000000000000000000000000000000000000038d7ea4c68000',
              metaInfo: {
                to: '0x9467223908395bb4112d3e740574d7889ee64487',
                type: 'ERC20_OUTGOING',
                token: {
                  name: 'Aave',
                  symbol: 'AAVE',
                  address: '0xD6DF932A45C0f255f85145f286eA0b292B21C90B',
                  decimal: 18,
                  logoUrl: 'https://assets.coingecko.com/coins/images/12645/large/AAVE.png?1601374110',
                },
                amount: 0.001,
                contractName: 'Aave',
              },
              networkId: 137,
              decodedData: {
                name: 'transfer',
                params: [
                  { name: '_to', type: 'address', value: '0x9467223908395bb4112d3e740574d7889ee64487' },
                  { name: '_value', type: 'uint256', value: '1000000000000000' },
                ],
              },
              internalTransactions: null,
            },
          },
          createdAt: '2023-02-21 14:21:30',
        },
      ];
      for (const transaction of transactions) {
        transaction.createdAt = date.mysqlDatetimeStringToDate(transaction.createdAt);
      }
      transactions = transactions.filter(({ accountAddress }) => accountAddress === '0x188c05a58D210abd83a64cfA15d8f0E91fFE861e');
      logger.info(`Running on chain sync service`);
      await syncAccountPastTransactions({ data: transactions });
    };

    return {
      syncPastTransactions,
      syncAccountPastTransactions,
    };
  }
);
