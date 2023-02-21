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
        USER_ACTION_STATUS: { APPROVE },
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
    /**
     * adding ABIs during initialization that will be used for decoding
     */
    abiDecoder.addABI(gnosisSafeAbi);
    abiDecoder.addABI(multiSendCallOnlyAbi);

    const THIRTY_DAYS = 1000 * 60 * 60 * 24 * 30;
    const GNOSIS_EXECUTION_TOPICS = [[EXECUTION_SUCCESS_TOPIC, EXECUTION_FAILURE_TOPIC]];

    /**
     * @return {Promise<[]>}: [{ networkId, accountAddress, transactionId, metadata, signingData, createdAt }]
     * @private
     */
    const _getInputData = async () =>
      sequelize.query(
        `SELECT account.account_address AS accountAddress, account.network_id AS networkId, transaction.id AS transactionId, transaction.metadata AS metadata, transaction.created_at as createdAt FROM transaction JOIN account ON transaction.account_id = account.id WHERE transaction.execution_status = '${CREATED}' AND account.is_active = 1;`,
        { type: sequelize.QueryTypes.SELECT }
      );

    /**
     * The last synced timestamp is the latest of:
     * 1. The oldest transaction timestamp
     * 2. 30 days ago
     *
     * This is used to optimize the number of blocks to lookback for past logs for each network.
     *
     * @param transactions:[{ networkId, accountAddress, transactionId, metadata, signingData, createdAt }]
     * @param currentTimestamp: timestamp in milliseconds
     * @return {Promise<number>}: timestamp in milliseconds
     */
    const _getOldestTimestampToSync = ({ transactions, currentTimestamp }) => {
      // find the oldest timestamp

      const oldestTransactionTimestamp = transactions.reduce((min, { createdAt }) => Math.min(min, createdAt.getTime()), currentTimestamp);

      // return latest of oldestTransactionTimestamp and 30 days ago
      return Math.max(oldestTransactionTimestamp, currentTimestamp - THIRTY_DAYS);
    };

    /**
     *
     * @param transactions: [{ networkId, accountAddress, transactionId, metadata, signingData, createdAt }]
     * @return {{}}:  { 1: { oldestBlock, currentBlock, transactions }, 137: { oldestBlock, currentBlock, transactions } }
     * @private
     */
    const _getNetworkIdWeb3Map = ({ transactions }) => {
      const networkIdWeb3Map = {};

      transactions.forEach(({ networkId }) => {
        if (!networkIdWeb3Map[networkId]) {
          networkIdWeb3Map[networkId] = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        }
      });

      return networkIdWeb3Map;
    };

    /**
     *
     * @param networkIdWeb3Map: { 1: web3Instance, 137: web3Instance }
     * @param networkIdOldestBlockMap: { 1: 123, 137: 456 }
     * @param networkIdCurrentBlockMap: { 1: 123, 137: 456 }
     * @param networkGroupedTransactions: { 1: [{ networkId, accountAddress, transactionId, metadata, signingData, createdAt }], 137: [{ networkId, accountAddress, transactionId, metadata, signingData, createdAt }] }
     * @return {Promise<{}>}: { 1: [{ transactionHash, blockNumber, logIndex, topics, data, address }], 137: [{ transactionHash, blockNumber, logIndex, topics, data, address }] }
     * @private
     */
    const _getPastLogsForNetworks = async ({ networkIdWeb3Map, networkIdOldestBlockMap, networkIdCurrentBlockMap, networkGroupedTransactions }) => {
      const networkIds = Object.keys(networkIdWeb3Map);

      const requests = networkIds.map((networkId) => {
        const web3Instance = networkIdWeb3Map[networkId];
        const oldestBlock = networkIdOldestBlockMap[networkId];
        const currentBlock = networkIdCurrentBlockMap[networkId];
        const addresses = _.uniq(networkGroupedTransactions[networkId].map(({ accountAddress }) => accountAddress));

        return web3Instance.eth.getPastLogs({
          fromBlock: oldestBlock,
          toBlock: currentBlock,
          address: addresses,
          topics: GNOSIS_EXECUTION_TOPICS,
        });
      });

      const results = await Promise.allSettled(requests);

      const result = {};

      networkIds.forEach((networkId, index) => {
        const { status, value, reason } = results[index];
        if (status === 'fulfilled') {
          result[networkId] = value;
        } else {
          logger.error(`Error while getting past logs for networkId ${networkId}: ${reason}`);
        }
      });

      return result;
    };

    /**
     * Returns a map of networkId to the block number at the given timestamp
     * @param networkIdWeb3Map: { 1: web3Instance, 137: web3Instance }
     * @param timestamp: timestamp in milliseconds
     * @return {Promise<{}>}: { 1: blockNumber, 137: blockNumber }
     * @private
     */
    const _getNetworkIdBlockMap = async ({ networkIdWeb3Map, timestamp }) => {
      const networkIdOldestBlockMap = {};

      const networkIds = Object.keys(networkIdWeb3Map);

      const requests = networkIds.map((networkId) => {
        const web3Instance = networkIdWeb3Map[networkId];
        const ethDater = new EthDater(web3Instance);
        return ethDater.getDate(timestamp, false);
      });

      const results = await Promise.allSettled(requests);

      networkIds.forEach((networkId, index) => {
        const { status, value, reason } = results[index];
        if (status === 'fulfilled') {
          networkIdOldestBlockMap[networkId] = value.block;
        } else {
          logger.error(`Error while getting oldest block for networkId ${networkId}: ${reason}`);
        }
      });

      return networkIdOldestBlockMap;
    };

    /**
     * Split gnosis::multisend transaction data into individual gnosis transactions for given account
     * @param multiSendData: string
     * @param accountAddress: string
     * @return {[]}: [{ to, value, input }]
     * @private
     */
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

    /**
     * Decode gnosis::multisend transaction input into individual gnosis transactions for a given account
     * @param transaction: { to, value, input }
     * @param receipt: { status, logs }
     * @param accountAddress: string
     * @return {Promise<[]>}: [{ transaction: { to, value, input }, receipt: { status, logs } }]
     * @private
     */
    const _decodeBatchTransaction = ({ transaction, receipt, accountAddress }) => {
      accountAddress = web3.toCheckSum(accountAddress);

      const encodedBatchTxns = abiDecoder.decodeMethod(transaction.input);

      if (!encodedBatchTxns || encodedBatchTxns.name !== 'multiSend') {
        return [];
      }

      const result = [];

      const internalTxns = _splitBatchTransactions({ multiSendData: encodedBatchTxns.params[0].value, accountAddress });

      internalTxns.forEach((txn) => {
        const { to, value, input } = txn;
        result.push({
          transaction: {
            to,
            value,
            input,
          },
          receipt: {
            transactionHash: receipt.transactionHash,
            blockNumber: receipt.blockNumber,
            status: receipt.status,
            logs: [],
          },
        });
      });

      receipt.logs
        .filter((log) => log.address === accountAddress)
        .filter((log) => GNOSIS_EXECUTION_TOPICS[0].includes(log.topics[0]))
        .forEach((log, index) => {
          result[index].receipt.logs.push(log);
        });

      return result;
    };

    /**
     * Decode gnosis::execTransaction transaction input
     * @param txnInput: string
     * @param nonce
     * @param networkIdWeb3Map
     * @param safeAddress
     * @param networkId
     * @return {{data: {data: string, safeTxGas: string, baseGas: string, refundReceiver: string, operation: string, gasPrice: string, to: string, gasToken: string, signatures: string, value: string}, success: boolean}}
     * @private
     */
    const _getExecTransactionData = async ({ txnInput, nonce, networkIdWeb3Map, accountAddress, networkId }) => {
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

        const safeContract = new networkIdWeb3Map[networkId].eth.Contract(gnosisSafeAbi, accountAddress);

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

    const _getBlockChainTransactionsAndReceipts = async ({ fetchTransactionsRequest }) => {
      const [blockchainTransactions, blockchainTransactionReceipts] = await Promise.all([
        web3.fetchTransactions(fetchTransactionsRequest),
        web3.fetchTransactionReceipts(fetchTransactionsRequest),
      ]);

      blockchainTransactions
        .filter(({ success }) => !success)
        .forEach(({ networkId, transactionHash }) => {
          logger.error(`Transaction ${transactionHash} could not be fetched from blockchain for networkId ${networkId}`);
        });
      blockchainTransactionReceipts
        .filter(({ success }) => !success)
        .forEach(({ networkId, transactionHash }) => {
          logger.error(`Transaction receipt ${transactionHash} could not be fetched from blockchain for networkId ${networkId}`);
        });

      return {
        blockchainTransactions: blockchainTransactions.filter(({ success }) => success),
        blockchainTransactionReceipts: blockchainTransactionReceipts.filter(({ success }) => success),
      };
    };

    const _getBlockTimestampMap = async ({ networkId, blockNumbers }) => {
      const blocks = await web3.fetchBlocks(blockNumbers, networkId);

      const blockTimestampMap = {};

      blocks
        .filter(({ success }) => !success)
        .forEach(({ blockNumber }) => {
          logger.error(`Block ${blockNumber} could not be fetched from blockchain for networkId ${networkId}`);
        });

      blocks
        .filter(({ success }) => success)
        .forEach(({ blockNumber, block }) => {
          blockTimestampMap[blockNumber] = block.timestamp;
        });

      return blockTimestampMap;
    };

    const _generateBulkUpdateQuery = ({ transactionStatuses }) => {
      const query = 'INSERT INTO `transaction` (id, transaction_hash, execution_status, executed_at) VALUES ';
      const updateQuery =
        ' ON DUPLICATE KEY UPDATE transaction_hash = VALUES(transaction_hash), execution_status = VALUES(execution_status), executed_at = VALUES(executed_at);';
      const values = [];

      transactionStatuses.forEach(({ transactionId, transactionHash, status, executedAt }) => {
        values.push(`('${transactionId}', '${transactionHash}', '${status}', '${executedAt}')`);
      });

      return query + values.join(',') + updateQuery;
    };

    const syncAccountPastTransactions = async ({ data: transactions }) => {
      // 1. get last synced timestamp for this job or (last created txn timestamp or 1 month whichever is later)
      // 2. get the block numbers before that timestamp
      // 3. run get past events for each network across that block number
      // for all the accounts with the ExecutionSuccess and ExecutionFailure events
      // 4. create a mapping between safe address and the transactions from the logs
      // 5. get all the transactions for those hashes using a batch request of web3 to optimise the calls
      // 6. create a decoder
      // 7. add multisend and safe abi to the decoder to decode the transactions
      // 8. write status pickup logic for each of them
      // 9. update the transaction status in the db

      const currentTimestamp = Date.now();

      // get timestamp for oldest transaction to be synced
      const oldestTimestamp = _getOldestTimestampToSync({ transactions, currentTimestamp });

      // get block numbers at last synced timestamp and current timestamp
      const networkIdWeb3Map = _getNetworkIdWeb3Map({ transactions });

      const [networkIdOldestBlockMap, networkIdCurrentBlockMap] = await Promise.all([
        _getNetworkIdBlockMap({ networkIdWeb3Map, timestamp: oldestTimestamp }),
        _getNetworkIdBlockMap({ networkIdWeb3Map, timestamp: currentTimestamp }),
      ]);

      const networkIdsWhichHaveBlock = _.intersection(Object.keys(networkIdOldestBlockMap), Object.keys(networkIdCurrentBlockMap)).map((networkId) =>
        parseInt(networkId, 10)
      );

      // section:1
      // The transactions which do not have a block number cannot be processed further
      const transactionsWithoutBlock = transactions.filter(({ networkId }) => !networkIdsWhichHaveBlock.includes(networkId));

      const networkGroupedTransactionsWithoutBlock = _.groupBy(transactionsWithoutBlock, 'networkId');
      Object.entries(networkGroupedTransactionsWithoutBlock).forEach(([networkId, txns]) => {
        const currentBlockNumberFound = !!networkIdCurrentBlockMap[networkId];
        const oldestBlockNumberFound = !!networkIdOldestBlockMap[networkId];
        logger.error(
          `Transactions ${txns.map(
            ({ transactionId }) => transactionId
          )} cannot be processed as currentBlockNumber found: ${currentBlockNumberFound} and oldestBlockNumber found: ${oldestBlockNumberFound} networkId ${networkId}`
        );
      });
      // end of section:1

      // section:2
      // transactions which have block numbers can be processed further

      // section:2.1
      const transactionsWithBlock = transactions.filter(({ networkId }) => networkIdsWhichHaveBlock.includes(networkId));

      const networkGroupedTransactionsWithBlock = _.groupBy(transactionsWithBlock, 'networkId');

      // using getPastLogs to identify the transaction hashes that resulted in ExecutionSuccess and ExecutionFailure events
      const networkIdLogs = await _getPastLogsForNetworks({
        networkIdWeb3Map,
        networkIdOldestBlockMap,
        networkIdCurrentBlockMap,
        networkGroupedTransactions: networkGroupedTransactionsWithBlock,
      });

      // create a mapping of networkId:accountAddress:transactionHashes
      const networkIdAcctAddrDetails = {};

      for (const [networkId, logs] of Object.entries(networkIdLogs)) {
        const sortedLogs = _.sortBy(logs, ['blockNumber', 'transactionIndex', 'logIndex']);

        networkIdAcctAddrDetails[networkId] = {
          accounts: {},
        };

        const blockNumbers = _.uniq(logs.map(({ blockNumber }) => blockNumber));
        const blockTimestampMap = await _getBlockTimestampMap({ networkId, blockNumbers });

        sortedLogs.forEach((log) => {
          const { address, transactionHash, blockNumber } = log;
          if (!networkIdAcctAddrDetails[networkId].accounts[address]) {
            networkIdAcctAddrDetails[networkId].accounts[address] = {
              blocks: {},
            };
          }

          if (!networkIdAcctAddrDetails[networkId].accounts[address].blocks[blockNumber]) {
            networkIdAcctAddrDetails[networkId].accounts[address].blocks[blockNumber] = {
              transactionHashesInOrder: [],
              transactionHashes: {},
            };
          }

          // the transaction hashes are sorted by blockNumber, transactionIndex and logIndex so from oldest to newest
          // we should remove duplicates as well, since multiple transactions can be executed in a single block or as a batch transaction
          if (!networkIdAcctAddrDetails[networkId].accounts[address].blocks[blockNumber].transactionHashes[transactionHash]) {
            networkIdAcctAddrDetails[networkId].accounts[address].blocks[blockNumber].transactionHashesInOrder.push(transactionHash);
            networkIdAcctAddrDetails[networkId].accounts[address].blocks[blockNumber].transactionHashes[transactionHash] = {
              // this is the count of the number of times tells us the number of transactions batched in a single transaction
              count: 0,
            };
            networkIdAcctAddrDetails[networkId].accounts[address].blocks[blockNumber].timestamp = blockTimestampMap[blockNumber];
          }

          networkIdAcctAddrDetails[networkId].accounts[address].blocks[blockNumber].transactionHashes[transactionHash].count++;
        });
      }
      // end of section:2.1

      // we now have all the transactions that have been executed for each account and their hashes

      // section:2.2
      // we should now fetch the transaction and transaction receipt from blockchain to decode and map it to the transaction in the db
      const fetchTransactionsRequest = Object.entries(networkIdAcctAddrDetails)
        .map(([networkId, { accounts: acctAddrDetails }]) => {
          const transactionHashes = Object.values(acctAddrDetails)
            .map(({ blocks }) => Object.values(blocks).map(({ transactionHashesInOrder }) => transactionHashesInOrder))
            .flat(2);
          const uniqueTransactionHashes = _.uniq(transactionHashes);
          return uniqueTransactionHashes.map((transactionHash) => ({ networkId, transactionHash }));
        })
        .flat();

      // adding placeholders to fill transactions and transaction receipts
      fetchTransactionsRequest.forEach(({ networkId, transactionHash }) => {
        if (!networkIdAcctAddrDetails[networkId].transactions) {
          networkIdAcctAddrDetails[networkId].transactions = {};
        }
        networkIdAcctAddrDetails[networkId].transactions[transactionHash] = {};
      });

      // blockchainTransactions:[{ transactionHash, networkId, transaction }]
      // blockchainTransactionReceipts:[{ transactionHash, networkId, receipt }]
      const { blockchainTransactions, blockchainTransactionReceipts } = await _getBlockChainTransactionsAndReceipts({ fetchTransactionsRequest });

      blockchainTransactions.forEach(({ networkId, transactionHash, transaction }) => {
        networkIdAcctAddrDetails[networkId].transactions[transactionHash].transaction = transaction;
      });
      blockchainTransactionReceipts.forEach(({ networkId, transactionHash, receipt }) => {
        networkIdAcctAddrDetails[networkId].transactions[transactionHash].receipt = receipt;
      });
      // end of section:2.2

      // section:2.3.1
      // we should now fetch the nonce for each account to be able to map it to the transaction in the db
      const getSafesNonceRequest = Object.entries(networkIdAcctAddrDetails)
        .map(([networkId, { accounts: acctAddrBlockDetails }]) =>
          Object.entries(acctAddrBlockDetails).map(([safeAddress, { blocks: blockDetails }]) => {
            const blocksNumbers = Object.keys(blockDetails);
            return blocksNumbers.map((blockNumber) => ({ safeAddress, networkId, blockNumber }));
          })
        )
        .flat(3);
      // response: [{ safeAddress, networkId, blockNumber, success, error, nonce }]
      const safesNonceAtBlock = await gnosisUtils.getSafesNonceAtBlock({ requests: getSafesNonceRequest, networkIdWeb3Map });

      // log errors
      safesNonceAtBlock
        .filter(({ success }) => !success)
        .forEach(({ safeAddress, networkId, blockNumber, error }) => {
          logger.error(
            `Error while fetching nonce for safeAddress: ${safeAddress} on networkId: ${networkId} at blockNumber: ${blockNumber} with error: ${error}`
          );
        });

      // creating a map of at which nonce which transaction hash got executed
      // build a mapping of networkId:accountAddress:nonce:transactionHash
      safesNonceAtBlock
        .filter(({ success }) => success)
        .forEach(({ safeAddress, networkId, blockNumber, nonce }) => {
          const transactionHashesLatestToOldest = _.reverse(
            networkIdAcctAddrDetails[networkId].accounts[safeAddress].blocks[blockNumber].transactionHashesInOrder
          );

          if (!networkIdAcctAddrDetails[networkId].accounts[safeAddress].nonces) {
            networkIdAcctAddrDetails[networkId].accounts[safeAddress].nonces = {};
          }

          transactionHashesLatestToOldest.forEach((transactionHash) => {
            const txnsInHash = networkIdAcctAddrDetails[networkId].accounts[safeAddress].blocks[blockNumber].transactionHashes[transactionHash].count;

            let currentNonce = nonce - 1;
            // if txnsInHash is more than one, tag it as batch txn to decode it later

            const blockchainTransaction = networkIdAcctAddrDetails[networkId].transactions[transactionHash].transaction;
            const blockchainTransactionReceipt = networkIdAcctAddrDetails[networkId].transactions[transactionHash].receipt;

            let internalTxns;

            if (txnsInHash > 1) {
              internalTxns = _decodeBatchTransaction({
                transaction: blockchainTransaction,
                receipt: blockchainTransactionReceipt,
                accountAddress: safeAddress,
              });

              // txns are ordered from oldest to newest, we need to reverse it to match the nonce order
              internalTxns = _.reverse(internalTxns);
            } else {
              internalTxns = [
                {
                  transaction: blockchainTransaction,
                  receipt: blockchainTransactionReceipt,
                },
              ];
            }

            for (let i = 0; i < txnsInHash; i++) {
              networkIdAcctAddrDetails[networkId].accounts[safeAddress].nonces[currentNonce] = {
                transactionHash,
                transaction: internalTxns[i].transaction,
                receipt: internalTxns[i].receipt,
              };

              currentNonce--;
            }
          });
        });
      // end of section:2.3.1

      // section:2.3.2
      // build the mapping b/w db txn with nonce to blockchain txn hash

      const transactionStatuses = [];

      for (const { accountAddress, networkId, transactionId, metadata } of transactions) {
        const {
          input: { [APPROVE]: approveMetadata },
        } = metadata;
        const { nonce } = approveMetadata;
        if (!networkIdAcctAddrDetails[networkId].accounts[accountAddress].nonces[nonce]) {
          // we don't have a transaction hash for this nonce
          // we cannot process this
          logger.error(
            `No transaction hash found for nonce: ${nonce} for accountAddress: ${accountAddress} on networkId: ${networkId} for transactionId: ${transactionId} in db`
          );
        } else {
          // we have a transaction hash for this nonce and can be processed
          const { transaction: blockchainTransaction, receipt: txnReceipt } =
            networkIdAcctAddrDetails[networkId].accounts[accountAddress].nonces[nonce];

          // noinspection ES6RedundantAwait
          const execTransactionData = await _getExecTransactionData({
            txnInput: blockchainTransaction.input,
            nonce,
            networkIdWeb3Map,
            accountAddress,
            networkId,
          });

          if (!execTransactionData.success) {
            continue;
          }

          const { transactionHash } = networkIdAcctAddrDetails[networkId].accounts[accountAddress].nonces[nonce];
          const executedAt = networkIdAcctAddrDetails[networkId].accounts[accountAddress].blocks[txnReceipt.blockNumber].timestamp;

          // check reject case
          if (execTransactionData.data.value === '0' && execTransactionData.data.data === '0x') {
            // this transaction was rejected
            // we should mark this transaction as rejected
            transactionStatuses.push({
              transactionId,
              status: REJECTED,
              transactionHash,
              executedAt,
            });
          } else if (execTransactionData.contractTransactionHash === approveMetadata.contractTransactionHash) {
            // this transaction was the one that got executed
            // we should mark this transaction execution status based on the txn receipt status
            if (txnReceipt.status === false) {
              // txn failed
              transactionStatuses.push({
                transactionId,
                status: FAILED,
                transactionHash,
                executedAt,
              });
            } else if (txnReceipt.logs.some(({ topics }) => topics[0] === EXECUTION_SUCCESS_TOPIC)) {
              // txn success
              transactionStatuses.push({
                transactionId,
                status: SUCCESSFUL,
                transactionHash,
                executedAt,
              });
            } else {
              // txn failed
              transactionStatuses.push({
                transactionId,
                status: FAILED,
                transactionHash,
                executedAt,
              });
            }
          } else {
            transactionStatuses[transactionId] = {
              status: NOT_EXECUTABLE,
              transactionHash: null,
              executedAt: null,
            };
            // some other txn got executed at this nonce
            // mark this as not executable
          }
        }
      }
      // end of section:2.3.2

      if (transactionStatuses.length === 0) {
        logger.info('No transactions to update');
        return;
      }

      const updateQuery = _generateBulkUpdateQuery({ transactionStatuses });

      await sequelize.query(updateQuery);

      // Next steps
      // if there are multiple txns in db with same nonce, we should find out which one got executed
      // which ever did not match the blockchain txn hash should be marked not executable
      // which ever matched should be marked the status based on hash

      // if nothing matches the pending txn, we should create that transaction
      // check db for txns irrespective of status at that nonce
      // if matched, overwrite the status
      // if not matched, create a new txn
    };

    const syncPastTransactions = async () => {
      const input = await _getInputData();
      if (input.length === 0) {
        return;
      }
      await syncAccountPastTransactions({ data: input });

      // test setup
      // const transactions = [{"accountAddress":"0x6832dc0375845b652288eA87aC6a6285437D4701","networkId":137,"transactionId":"476c4047-e3c3-447f-9f7b-3c58efc5a332","metadata":{"input":{"REJECT":{"to":"0x6832dc0375845b652288eA87aC6a6285437D4701","data":"0x","nonce":25,"value":0,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0xe3f46013adda9243d436a12343cabddb7c06ed77bfc16f2e4beea488d381ab4b"},"APPROVE":{"to":"0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33","data":"0x","nonce":25,"value":1e+23,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0x5418da4ba08679de14f019decf15d5a43bd1deadfdf77ef82cef498afa51c3cc"}},"rawTransaction":{"to":"0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33","data":null,"value":1e+23}},"createdAt":"2023-02-20 18:08:46"},{"accountAddress":"0x6832dc0375845b652288eA87aC6a6285437D4701","networkId":137,"transactionId":"5740b351-5ba3-4f8d-acf3-45f588d1d474","metadata":{"input":{"REJECT":{"to":"0x6832dc0375845b652288eA87aC6a6285437D4701","data":"0x","nonce":21,"value":0,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0xcedc9956392291fc2cd2c088834088daecb2e3ff3bd481696ac137794e834933"},"APPROVE":{"to":"0x6832dc0375845b652288eA87aC6a6285437D4701","data":"0x0d582f13000000000000000000000000d804ab3355a634aebd45e1252d6208807defd5540000000000000000000000000000000000000000000000000000000000000002","nonce":21,"value":0,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0x63dd7330df3b50b090c0656e95cd22f129f1243e74bb1643f6b821d1b7c4ee67"}},"rawTransaction":{"to":"0x6832dc0375845b652288eA87aC6a6285437D4701","data":"0x0d582f13000000000000000000000000d804ab3355a634aebd45e1252d6208807defd5540000000000000000000000000000000000000000000000000000000000000002","value":0}},"createdAt":"2023-02-14 19:52:53"},{"accountAddress":"0x6832dc0375845b652288eA87aC6a6285437D4701","networkId":137,"transactionId":"6597a75d-1142-4284-af4b-d8e9a478e01b","metadata":{"input":{"REJECT":{"to":"0x6832dc0375845b652288eA87aC6a6285437D4701","data":"0x","nonce":24,"value":0,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0xf44ec3bc8ba07361356d79e9acd46e4f222c611c9c01241dee5c5ba4fcc87d63"},"APPROVE":{"to":"0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33","data":"0x","nonce":24,"value":1e+23,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0xb11728c216202a3244a183636f3af845fcf0135f05e9d729c3002eed5c2d12a0"}},"rawTransaction":{"to":"0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33","data":null,"value":1e+23}},"createdAt":"2023-02-17 16:32:16"},{"accountAddress":"0x6832dc0375845b652288eA87aC6a6285437D4701","networkId":137,"transactionId":"67480740-35ae-4287-9ab9-869c86e54a12","metadata":{"input":{"REJECT":{"to":"0x6832dc0375845b652288eA87aC6a6285437D4701","data":"0x","nonce":23,"value":0,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0x7eec1583ae5dcdded0ceb059a1ce4bec35bc159a4f3b28f3c4bf7241314d24b3"},"APPROVE":{"to":"0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33","data":"0x","nonce":23,"value":1e+23,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0x3de19941b400e02b8e1fc422296efe14141d85f4628a1bdd16a8e9f2a344ad44"}},"rawTransaction":{"to":"0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33","data":null,"value":1e+23}},"createdAt":"2023-02-16 10:06:35"},{"accountAddress":"0x6832dc0375845b652288eA87aC6a6285437D4701","networkId":137,"transactionId":"7d237963-6b9f-4e92-b5c4-55833fb5c3f9","metadata":{"input":{"REJECT":{"to":"0x6832dc0375845b652288eA87aC6a6285437D4701","data":"0x","nonce":22,"value":0,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0x9c483b070b12dead20ccc9a062dbc30cf6a582f26e15642d130f1f1ae8ee3f8c"},"APPROVE":{"to":"0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33","data":"0x","nonce":22,"value":5.08613849692014e+22,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0x4045a108b765f5bf70b5f942b32baa0315b6de99380ab024588c407449539e0b"}},"rawTransaction":{"to":"0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33","data":null,"value":5.08613849692014e+22}},"createdAt":"2023-02-14 20:02:00"},{"accountAddress":"0x6832dc0375845b652288eA87aC6a6285437D4701","networkId":137,"transactionId":"ced88ac1-baaa-4baf-8369-c6f5a9a7428a","metadata":{"input":{"REJECT":{"to":"0x6832dc0375845b652288eA87aC6a6285437D4701","data":"0x","nonce":19,"value":0,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0x8aff66d34b48cba64d908e402e68b589df367330da8442820ca026857e76ecd1"},"APPROVE":{"to":"0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33","data":"0x","nonce":19,"value":4e+22,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0xbe00a53edcd089e045fb1027a0f6dd3e72eaa4eb206cbeac731e45343486d624"}},"rawTransaction":{"to":"0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33","data":null,"value":4e+22}},"createdAt":"2023-02-11 15:37:42"},{"accountAddress":"0x6832dc0375845b652288eA87aC6a6285437D4701","networkId":137,"transactionId":"ded272ba-b5c3-4823-81c7-b79eb0820df6","metadata":{"input":{"REJECT":{"to":"0x6832dc0375845b652288eA87aC6a6285437D4701","data":"0x","nonce":20,"value":0,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0x0a583561ceb3fab3af3bd88e1d81d0b9a636157124b980b05a2404e34df9c971"},"APPROVE":{"to":"0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33","data":"0x","nonce":20,"value":5.722595e+22,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0x80d8e4ad1af17448ce43ed885c79bef43bf0e90e963a2815e51796bfc8489202"}},"rawTransaction":{"to":"0x58f367E88CC6B7cA9F07b01A3DfA98f1cE952D33","data":null,"value":5.722595e+22}},"createdAt":"2023-02-13 19:21:54"},{"accountAddress":"0x188c05a58D210abd83a64cfA15d8f0E91fFE861e","networkId":137,"transactionId":"7f5854e3-1764-4121-8bf7-eed18797c357","metadata":{"input":{"REJECT":{"to":"0x188c05a58D210abd83a64cfA15d8f0E91fFE861e","data":"0x","nonce":54,"value":0,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0x8650ea16d1b191ab6a3bdde1a6402b1854925bc2360366e8923a1ac1f69b60d7"},"APPROVE":{"to":"0x9467223908395bb4112d3e740574d7889ee64487","data":"0x","nonce":54,"value":"10000000000000000","baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x5970892478aC8987B7069819eE307D0C255528cc","contractTransactionHash":"0xf626110c9d510ab60539e2873bf67ed13f27906183a4840d8c56cea983642fab"}},"decodedInput":{"to":"0x9467223908395bb4112d3e740574d7889ee64487","from":null,"value":"0x2386f26fc10000","rawData":"0x","networkId":137}},"createdAt":"2023-02-21 14:19:53"},{"accountAddress":"0x188c05a58D210abd83a64cfA15d8f0E91fFE861e","networkId":137,"transactionId":"3c48f43e-44d9-4228-8a60-844faa9dd67d","metadata":{"input":{"REJECT":{"to":"0x188c05a58D210abd83a64cfA15d8f0E91fFE861e","data":"0x","nonce":55,"value":0,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0x3b68ded3ba01fb5f0eb7007731518bdd3457f7f3ac0a7cb5903988356c6aecb4"},"APPROVE":{"to":"0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174","data":"0xa9059cbb0000000000000000000000009467223908395bb4112d3e740574d7889ee644870000000000000000000000000000000000000000000000000000000000002710","nonce":55,"value":0,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x5970892478aC8987B7069819eE307D0C255528cc","contractTransactionHash":"0x80155d5cf0d5c938c7318b0145955ba75f54a90266c43a31b30d24d0700ef1e1"}},"decodedInput":{"to":"0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174","from":null,"value":"0x0","rawData":"0xa9059cbb0000000000000000000000009467223908395bb4112d3e740574d7889ee644870000000000000000000000000000000000000000000000000000000000002710","metaInfo":{"to":"0x9467223908395bb4112d3e740574d7889ee64487","type":"ERC20_OUTGOING","token":{"name":"USD Coin","symbol":"USDC","address":"0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174","decimal":6,"logoUrl":"https://assets.coingecko.com/coins/images/6319/large/USD_Coin_icon.png?1547042389"},"amount":0.01,"contractName":"USD Coin"},"networkId":137,"decodedData":{"name":"transfer","params":[{"name":"_to","type":"address","value":"0x9467223908395bb4112d3e740574d7889ee64487"},{"name":"_value","type":"uint256","value":"10000"}]},"internalTransactions":null}},"createdAt":"2023-02-21 14:20:35"},{"accountAddress":"0x188c05a58D210abd83a64cfA15d8f0E91fFE861e","networkId":137,"transactionId":"e2456b7b-554d-4e34-93a7-cc7ae8b03f39","metadata":{"input":{"REJECT":{"to":"0x188c05a58D210abd83a64cfA15d8f0E91fFE861e","data":"0x","nonce":56,"value":0,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x0000000000000000000000000000000000000000","contractTransactionHash":"0xc03060980b5a45f1da10344b403612e8524786b99a6fb954370d7ca2d5a10bfa"},"APPROVE":{"to":"0xD6DF932A45C0f255f85145f286eA0b292B21C90B","data":"0xa9059cbb0000000000000000000000009467223908395bb4112d3e740574d7889ee6448700000000000000000000000000000000000000000000000000038d7ea4c68000","nonce":56,"value":0,"baseGas":0,"gasPrice":0,"gasToken":"0x0000000000000000000000000000000000000000","operation":0,"safeTxGas":0,"refundReceiver":"0x5970892478aC8987B7069819eE307D0C255528cc","contractTransactionHash":"0xc397893cb17004bc9088393d8b6850cc5f241768396c5dd30015d8c532e94a4c"}},"decodedInput":{"to":"0xD6DF932A45C0f255f85145f286eA0b292B21C90B","from":null,"value":"0x0","rawData":"0xa9059cbb0000000000000000000000009467223908395bb4112d3e740574d7889ee6448700000000000000000000000000000000000000000000000000038d7ea4c68000","metaInfo":{"to":"0x9467223908395bb4112d3e740574d7889ee64487","type":"ERC20_OUTGOING","token":{"name":"Aave","symbol":"AAVE","address":"0xD6DF932A45C0f255f85145f286eA0b292B21C90B","decimal":18,"logoUrl":"https://assets.coingecko.com/coins/images/12645/large/AAVE.png?1601374110"},"amount":0.001,"contractName":"Aave"},"networkId":137,"decodedData":{"name":"transfer","params":[{"name":"_to","type":"address","value":"0x9467223908395bb4112d3e740574d7889ee64487"},{"name":"_value","type":"uint256","value":"1000000000000000"}]},"internalTransactions":null}},"createdAt":"2023-02-21 14:21:30"}];
      // transactions.forEach((transaction) => transaction.createdAt = date.mysqlDatetimeStringToDate(transaction.createdAt));
      // await syncAccountPastTransactions({ data: transactions });
    };

    return {
      syncPastTransactions,
      // syncAccountPastTransactionsEventHandler: eventService.subscribeToAppEvent(
      //   [events.GNOSIS_MIGRATION.PAST_TRANSACTION],
      //   syncAccountPastTransactions
      // ),
      syncAccountPastTransactions,
    };
  }
);
