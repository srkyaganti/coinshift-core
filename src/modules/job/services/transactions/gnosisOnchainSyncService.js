const { define } = require('src/containerHelper');
const _ = require('lodash');
const abiDecoder = require('abi-decoder');
const EthDater = require('ethereum-block-by-date');
const { decodeMethod } = require('abi-decoder');
const multiSendCallOnlyV130 = require('../../../blockchain/services/evm/gnosis/assets/v1.3.0/multi_send_call_only.json');
const gnosis = require('../../../../constants/gnosis');

module.exports = define(
  'gnosisOnchainSyncService',
  ({
    cache,
    logger,
    sequelize: { sequelize },
    constants: {
      gnosis: { EXECUTION_SUCCESS_TOPIC, EXECUTION_FAILED_TOPIC },
      TRANSACTION: {
        USER_ACTION_STATUS: { APPROVE, REJECT },
        EXECUTION_STATUS: {
          CREATED,
          // NOT_EXECUTABLE,
          // REJECTED,
          // SUCCESSFUL
        },
      },
      events,
    },
    web3,
    gnosisAssets: {
      latest: {
        gnosisSafe: { abi: gnosisSafeAbi },
        multiSendCallOnlyV130: { abi: multiSendCallOnlyAbi },
      },
    },
    gnosisUtils,
    // gnosisService,
    // transactionRepository,
    eventService,
    config,
  }) => {
    /**
     * adding ABIs during initialization that will be used for decoding
     */
    abiDecoder.addABI(gnosisSafeAbi);
    abiDecoder.addABI(multiSendCallOnlyAbi);

    const THIRTY_DAYS = 1000 * 60 * 60 * 24 * 30;
    const GNOSIS_EXECUTION_TOPICS = [[EXECUTION_SUCCESS_TOPIC, EXECUTION_FAILED_TOPIC]];

    /**
     * @return {Promise<[]>}: [{ networkId, accountAddress, transactionId, metadata, signingData, createdAt }]
     * @private
     */
    const _getInputData = async () =>
      sequelize.query(
        `SELECT account.id AS accountId, account.account_address AS accountAddress, account.networkId AS networkId, transaction.id AS transactionId, transaction.metadata AS metadata, transaction.signing_data AS signingData, transaction.created_at as createdAt FROM transaction JOIN account ON transaction.account_id = account.id WHERE transaction.execution_status = '${CREATED}' AND account.is_active = 1;`,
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
    const _getOldestTimestampToSync = async ({ transactions, currentTimestamp }) => {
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
        const addresses = networkGroupedTransactions[networkId].map(({ accountAddress }) => accountAddress);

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

      const requests = networkIds.map(({ networkId }) => {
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
    const _decodeBatchTransaction = async ({ transaction, receipt, accountAddress }) => {
      accountAddress = web3.toChecksum(accountAddress);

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
            status: receipt.status,
            logs: [],
          },
        });
      });

      receipt.logs
        .filter((log) => log.address === accountAddress)
        .filter((log) => GNOSIS_EXECUTION_TOPICS.includes(log.topics[0]))
        .forEach((log, index) => {
          result[index].receipt.logs.push(log);
        });

      return result;
    };

    /**
     * Decode gnosis::execTransaction transaction input
     * @param txnInput: string
     * @return {{data: {data: string, safeTxGas: string, baseGas: string, refundReceiver: string, operation: string, gasPrice: string, to: string, gasToken: string, signatures: string, value: string}, success: boolean}}
     * @private
     */
    const _getExecTransactionData = (txnInput) => {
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

      // TODO: decode signatures to get signers and add it
      // NOTE: we need nonce for this, get nonce to this function and add decoded signatures

      return {
        success: true,
        data: {
          to,
          value: value || '0x',
          data: data || '0x',
          operation,
          safeTxGas,
          baseGas,
          gasPrice,
          gasToken,
          refundReceiver,
          signatures,
        },
      };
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

      const networkIdsWhichHaveBlock = _.intersection(Object.keys(networkIdOldestBlockMap), Object.keys(networkIdCurrentBlockMap));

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
      const networkIdLogs = _getPastLogsForNetworks({
        networkIdWeb3Map,
        networkIdOldestBlockMap,
        networkIdCurrentBlockMap,
        networkGroupedTransactions: networkGroupedTransactionsWithBlock,
      });

      // create a mapping of networkId:accountAddress:transactionHashes
      const networkIdAcctAddrDetails = {};

      for (const [networkId, logs] of Object.entries(networkIdLogs)) {
        const sortedLogs = _.sortBy(logs, ['blockNumber', 'transactionIndex', 'logIndex']);

        networkIdAcctAddrDetails[networkId] = {};

        sortedLogs.forEach((log) => {
          const { address, transactionHash, blockNumber } = log;
          if (!networkIdAcctAddrDetails[networkId][address]) {
            networkIdAcctAddrDetails[networkId][address] = {};
          }

          if (!networkIdAcctAddrDetails[networkId][address][blockNumber]) {
            networkIdAcctAddrDetails[networkId][address][blockNumber] = {
              transactionHashesInOrder: [],
              transactionHashes: {},
            };
          }

          // the transaction hashes are sorted by blockNumber, transactionIndex and logIndex so from oldest to newest
          // we should remove duplicates as well, since multiple transactions can be executed in a single block or as a batch transaction
          if (!networkIdAcctAddrDetails[networkId][address][blockNumber].transactionHashes[transactionHash]) {
            networkIdAcctAddrDetails[networkId][address][blockNumber].transactionHashesInOrder.push(transactionHash);
            networkIdAcctAddrDetails[networkId][address][blockNumber].transactionHashes[transactionHash] = {
              // this is the count of the number of times tells us the number of transactions batched in a single transaction
              count: 0,
            };
          }

          networkIdAcctAddrDetails[networkId][address][blockNumber].transactionHashes[transactionHash].count++;
        });
      }
      // end of section:2.1

      // we now have all the transactions that have been executed for each account and their hashes

      // section:2.2
      // we should now fetch the transaction and transaction receipt from blockchain to decode and map it to the transaction in the db
      const fetchTransactionsRequest = Object.entries(networkIdAcctAddrDetails)
        .map(([networkId, acctAddrDetails]) => {
          const transactionHashes = Object.values(acctAddrDetails)
            .map((blockNumberDetails) => Object.values(blockNumberDetails).transactionHashesInOrder)
            .flat(2);
          const uniqueTransactionHashes = _.uniq(transactionHashes);
          return uniqueTransactionHashes.map((transactionHash) => ({ networkId, transactionHash }));
        })
        .flat();

      // blockchainTransactions:[{ transactionHash, networkId, transaction }]
      // blockchainTransactionReceipts:[{ transactionHash, networkId, receipt }]
      const [blockchainTransactions, blockchainTransactionReceipts] = await _getBlockChainTransactionsAndReceipts({ fetchTransactionsRequest });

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
        .map(([networkId, acctAddrBlockDetails]) =>
          Object.entries(acctAddrBlockDetails).map(([safeAddress, blockDetails]) => {
            const blocks = Object.keys(blockDetails);
            return blocks.map((blockNumber) => ({ safeAddress, networkId, blockNumber }));
          })
        )
        .flat(3);
      // response: [{ safeAddress, networkId, blockNumber, success, error, nonce }]
      const safesNonceAtBlock = await gnosisUtils.getSafesNonceAtBlock({ requests: getSafesNonceRequest, networkIdWeb3Map });

      // NOTE: attaching nonce directly to the networkIdAcctAddrDetails is dangerous as some requests could fail
      // for failed blocknumbers, skip processing them and log the error

      // creating a map of at which nonce which transaction hash got executed
      // build a mapping of networkId:accountAddress:nonce:transactionHash
      safesNonceAtBlock.forEach(({ safeAddress, networkId, blockNumber, nonce }) => {
        const transactionHashesLatestToOldest = _.reverse(networkIdAcctAddrDetails[networkId][safeAddress][blockNumber].transactionHashesInOrder);

        transactionHashesLatestToOldest.forEach((transactionHash) => {
          const txnsInHash = networkIdAcctAddrDetails[networkId][safeAddress][blockNumber][transactionHash].count;
          networkIdAcctAddrDetails[networkId][safeAddress].nonces = {};
          let currentNonce = nonce - 1;
          // if txnsInHash is more than one, tag it as batch txn to decode it later

          let internalTxns = [
            {
              transaction: networkIdAcctAddrDetails[networkId][safeAddress][blockNumber][transactionHash].transaction,
              receipt: networkIdAcctAddrDetails[networkId][safeAddress][blockNumber][transactionHash].receipt,
            },
          ];

          if (txnsInHash > 1) {
            internalTxns = _decodeBatchTransaction({
              transaction: networkIdAcctAddrDetails[networkId][safeAddress][blockNumber][transactionHash].transaction,
              receipt: networkIdAcctAddrDetails[networkId][safeAddress][blockNumber][transactionHash].receipt,
            });

            internalTxns = _.reverse(internalTxns);
            networkIdAcctAddrDetails[networkId][safeAddress].nonces[currentNonce].isBatch = true;
          }

          for (let i = 0; i < txnsInHash; i++) {
            networkIdAcctAddrDetails[networkId][safeAddress][blockNumber][transactionHash].nonces[currentNonce].hash = transactionHash;
            networkIdAcctAddrDetails[networkId][safeAddress][blockNumber][transactionHash].nonces[currentNonce].transaction =
              internalTxns[i].transaction;
            networkIdAcctAddrDetails[networkId][safeAddress][blockNumber][transactionHash].nonces[currentNonce].receipt = internalTxns[i].receipt;

            currentNonce--;
          }
        });
      });
      // end of section:2.3.1

      // section:2.3.2
      // build the mapping b/w db txn with nonce to blockchain txn hash
      transactions.forEach(({ accountAddress, networkId, transactionId, metadata }) => {
        const { nonce, [APPROVE]: approveMetadata } = metadata;
        if (!networkIdAcctAddrDetails[networkId][accountAddress].nonces[nonce]) {
          // we don't have a transaction hash for this nonce
          // we cannot process this
        } else {
          // we have a transaction hash for this nonce and can be processed
          const { transaction: blockchainTransaction, receipt: txnReceipt } = networkIdAcctAddrDetails[networkId][accountAddress].nonces[nonce];

          const execTransactionData = _getExecTransactionData(blockchainTransaction.input);

          // check reject case
          if (execTransactionData.value === '0x' && execTransactionData.data === '0x') {
            // this transaction was rejected
            // we should mark this transaction as rejected
          } else if (
            approveMetadata.to === execTransactionData.to &&
            approveMetadata.value === execTransactionData.value &&
            approveMetadata.data === execTransactionData.data
          ) {
            // this transaction was the one that got executed
            // we should mark this transaction execution status based on the txn receipt status
            if (txnReceipt.status === false) {
              // txn failed
            } else if (txnReceipt.logs[0].topics[0] === EXECUTION_SUCCESS_TOPIC) {
              // txn success
            } else {
              // txn failed
            }
          } else {
            // some other txn got executed at this nonce
            // mark this as not executable
          }
        }
      });
      // end of section:2.3.2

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
      if (!input) return;
      await eventService.publishAppEvent([events.GNOSIS_MIGRATION.PAST_TRANSACTION], input);
    };

    return {
      syncPastTransactions,
      syncAccountPastTransactionsEventHandler: eventService.subscribeToAppEvent(
        [events.GNOSIS_MIGRATION.PAST_TRANSACTION],
        syncAccountPastTransactions
      ),
    };
  }
);
