const { define } = require('src/containerHelper');
const _ = require('lodash');
const abiDecoder = require('abi-decoder');
const EthDater = require('ethereum-block-by-date');
const multiSendCallOnlyV130 = require("../../../blockchain/services/evm/gnosis/assets/v1.3.0/multi_send_call_only.json");
const gnosis = require("../../../../constants/gnosis");
const {decodeMethod} = require("abi-decoder");

module.exports = define(
  'gnosisOnchainSyncService',
  ({
    cache,
    logger,
    sequelize: { sequelize },
    constants: {
      gnosis: {
        EXECUTION_SUCCESS_TOPIC,
        EXECUTION_FAILED_TOPIC,
      },
      TRANSACTION: {
        USER_ACTION_STATUS: {
          APPROVE,
          REJECT
        },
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
    abiDecoder.addABI(gnosisSafeAbi);
    abiDecoder.addABI(multiSendCallOnlyAbi);

    const _getInputData = async () =>
      sequelize.query(
        `SELECT account.id AS accountId, account.account_address AS accountAddress, account.networkId AS networkId, transaction.id AS transactionId, transaction.metadata AS metadata, transaction.signing_data AS signingData, transaction.created_at as createdAt FROM transaction JOIN account ON transaction.account_id = account.id WHERE transaction.execution_status = '${CREATED}' AND account.is_active = 1;`,
        { type: sequelize.QueryTypes.SELECT }
      );

    const SYNC_ACCOUNT_PAST_TRANSACTIONS_LAST_RUN = 'syncAccountPastTransactionsLastRun';
    const EXPIRY_TIME = 1000 * 60 * 60 * 24 * 7; // 1 week
    const THIRTY_DAYS = 1000 * 60 * 60 * 24 * 30;
    const GNOSIS_EXECUTION_TOPICS = [
      [EXECUTION_SUCCESS_TOPIC, EXECUTION_FAILED_TOPIC],
    ];

    const _getLastSyncedTimestamp = async ({ transactions, currentTimestamp }) => {
      const timestamp = await cache.get(SYNC_ACCOUNT_PAST_TRANSACTIONS_LAST_RUN);

      if (timestamp) {
        return timestamp;
      }

      // find the oldest timestamp
      const oldestTransactionTimestamp = transactions.reduce((min, { createdAt }) => Math.min(min, createdAt.getTime()), Number.MAX_SAFE_INTEGER);

      // return latest of oldestTransactionTimestamp and 30 days ago
      return Math.max(oldestTransactionTimestamp, currentTimestamp - THIRTY_DAYS);
    };

    const _getNetworkIdWeb3Map = ({ transactions }) => {
      const networkIdWeb3Map = {};

      transactions.forEach(({ networkId }) => {
        if (!networkIdWeb3Map[networkId]) {
          networkIdWeb3Map[networkId] = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        }
      });

      return networkIdWeb3Map;
    };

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

      const networkIdPastLogsMap = {};

      networkIds.forEach((networkId, index) => {
        const { status, value, reason } = results[index];
        if (status === 'fulfilled') {
          networkIdPastLogsMap[networkId] = value;
        } else {
          logger.error(`Error while getting past logs for networkId ${networkId}: ${reason}`);
        }
      });

      return networkIdPastLogsMap;
    };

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

    const _splitBatchTransactions = (multiSendData) => {
      let i = 0;
      const operations = [];

      while (i < multiSendData.length) {
        const to = `0x${multiSendData.slice(i + 2, i + 42)}`;
        const value = multiSendData.slice(i + 42, i + 106);
        const dataLength = Number(`0x${multiSendData.slice(i + 106, i + 170)}`) * 2;
        const data = `0x${multiSendData.slice(i + 170, i + 170 + dataLength)}`;
        i = i + 170 + dataLength;

        operations.push({ to, value, input: data });
      }

      return operations;
    };

    const _decodeBatchTransaction = async ({ transaction, receipt, accountAddress }) => {
      const encodedBatchTxns = abiDecoder.decodeMethod(transaction.input);

      const result = [];

      const internalTxns = _splitBatchTransactions(encodedBatchTxns);

      internalTxns.forEach(txn => {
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
          }
        });
      });

      receipt.logs.filter((log) => log.address.toLowerCase() === accountAddress.toLowerCase())
        .filter((log) => GNOSIS_EXECUTION_TOPICS.includes(log.topics[0]))
        .forEach((log, index) => {
          result[index].receipt.logs.push(log);
        });

      return result;
    }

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
        }
      };
    }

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

      // get last synced timestamp
      const lastSyncedTimestamp = _getLastSyncedTimestamp({ transactions, currentTimestamp });

      // get block numbers at last synced timestamp and current timestamp
      const networkIdWeb3Map = _getNetworkIdWeb3Map({ transactions });

      const [networkIdOldestBlockMap, networkIdCurrentBlockMap] = await Promise.all([
        _getNetworkIdBlockMap({ networkIdWeb3Map, timestamp: lastSyncedTimestamp }),
        _getNetworkIdBlockMap({ networkIdWeb3Map, timestamp: currentTimestamp }),
      ]);

      const networkIdsWhichHaveBlock = _.intersection(Object.keys(networkIdOldestBlockMap), Object.keys(networkIdCurrentBlockMap));

      // section:1
      // The transactions which do not have a block number cannot be processed further
      const transactionsWithoutBlock = transactions.filter(({ networkId }) => !networkIdsWhichHaveBlock.includes(networkId));

      const networkGroupedTransactionsWithoutBlock = _.groupBy(transactionsWithoutBlock, 'networkId');
      Object.entries(networkGroupedTransactionsWithoutBlock).forEach(([networkId, txns]) => {
        logger.error(
          `Transactions ${txns.map(({ transactionId }) => transactionId)} cannot be processed as block number is not found for networkId ${networkId}`
        );
      });
      // end of section:1

      // section:2
      // transactions which have block numbers can be processed further

      // section:2.1
      // using getPastLogs to identify the transaction hashes that resulted in ExecutionSuccess and ExecutionFailure events
      const transactionsWithBlock = transactions.filter(({ networkId }) => networkIdsWhichHaveBlock.includes(networkId));

      const networkGroupedTransactionsWithBlock = _.groupBy(transactionsWithBlock, 'networkId');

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
            };
          }

          // the transaction hashes are sorted by blockNumber, transactionIndex and logIndex so from oldest to newest
          // we should remove duplicates as well, since multiple transactions can be executed in a single block or as a batch transaction
          if (!networkIdAcctAddrDetails[networkId][address][blockNumber][transactionHash]) {
            networkIdAcctAddrDetails[networkId][address][blockNumber].transactionHashesInOrder.push(transactionHash);
            networkIdAcctAddrDetails[networkId][address][blockNumber][transactionHash] = {
              // this is the count of the number of times tells us the number of transactions batched in a single transaction
              count: 0,
            };
          }

          networkIdAcctAddrDetails[networkId][address][blockNumber][transactionHash] = {
            count: networkIdAcctAddrDetails[networkId][address][blockNumber][transactionHash].count + 1,
          };
        });
      }
      // end of section:2.1

      // we now have all the transactions that have been executed for each account and their hashes

      // section:2.2
      // we should now fetch the transaction and transaction receipt from blockchain to decode and map it to the transaction in the db
      const fetchTransactionsRequest = Object.entries(networkIdAcctAddrDetails)
        .map(([networkId, acctAddrDetails]) => {
          const transactionHashes = Object.values(acctAddrDetails)
            .map((blockNumberDetails) => {
              const transactionHashDetails = Object.values(blockNumberDetails);
              return Object.keys(transactionHashDetails);
            })
            .flat();
          const uniqueTransactionHashes = _.uniq(transactionHashes);
          return uniqueTransactionHashes.map((transactionHash) => ({ networkId, transactionHash }));
        })
        .flat();

      // response:[{ transactionHash, networkId, success, transaction }]
      const blockchainTransactions = await web3.fetchTransactions(fetchTransactionsRequest);
      // response:[{ transactionHash, networkId, success, receipt }]
      const blockchainTransactionReceipts = await web3.fetchTransactionReceipts(fetchTransactionsRequest);

      blockchainTransactions.forEach(({ networkId, transactionHash, success, transaction }) => {
        if (success) {
          networkIdAcctAddrDetails[networkId].transactions[transactionHash].transaction = transaction;
        } else {
          logger.error(`Transaction ${transactionHash} could not be fetched from blockchain for networkId ${networkId}`);
        }
      });
      blockchainTransactionReceipts.forEach(({ networkId, transactionHash, success, receipt }) => {
        if (success) {
          networkIdAcctAddrDetails[networkId].transactions[transactionHash].receipt = receipt;
        } else {
          logger.error(`Transaction receipt ${transactionHash} could not be fetched from blockchain for networkId ${networkId}`);
        }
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
        .flat(1);
      // response: [{ safeAddress, networkId, blockNumber, nonce }]
      const safesNonceAtBlock = await gnosisUtils.getSafesNonceAtBlock(getSafesNonceRequest);

      // creating a map of at which nonce which transaction hash got executed
      // build a mapping of networkId:accountAddress:nonce:transactionHash
      safesNonceAtBlock.forEach(({ safeAddress, networkId, blockNumber, nonce }) => {
        const transactionHashesLatestToOldest = _.reverse(networkIdAcctAddrDetails[networkId][safeAddress][blockNumber].transactionHashesInOrder);

        transactionHashesLatestToOldest.forEach((transactionHash) => {
          const txnsInHash = networkIdAcctAddrDetails[networkId][safeAddress][blockNumber][transactionHash].count;
          networkIdAcctAddrDetails[networkId][safeAddress].nonces = {};
          let currentNonce = nonce - 1;
          // if txnsInHash is more than one, tag it as batch txn to decode it later

          let internalTxns = [{
            transaction: networkIdAcctAddrDetails[networkId][safeAddress][blockNumber][transactionHash].transaction,
            receipt: networkIdAcctAddrDetails[networkId][safeAddress][blockNumber][transactionHash].receipt,
          }];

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
            networkIdAcctAddrDetails[networkId][safeAddress][blockNumber][transactionHash].nonces[currentNonce].transaction = internalTxns[i].transaction;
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
          } else {
            if (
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
        }
      });
      // end of section:2.3.2

      // Next steps
      // if there are multiple txns in db with same nonce, we should find out which one got executed
      // which ever did not match the blockchain txn hash should be marked not executable
      // which ever matched should be marked the status based on hash
      // if nothing matches, we should create that transaction

      // setting the current timestamp for the next run to continue from this timestamp
      cache.set(SYNC_ACCOUNT_PAST_TRANSACTIONS_LAST_RUN, currentTimestamp, EXPIRY_TIME);
    };

    const syncPastTransactions = async () => {
      const input = await _getInputData();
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
