const { define } = require('src/containerHelper');
const _ = require('lodash');
// const abiDecoder = require('abi-decoder');
const EthDater = require('ethereum-block-by-date');

module.exports = define(
  'gnosisOnchainSyncService',
  ({
    cache,
    logger,
    sequelize: { sequelize },
    constants: {
      TRANSACTION: {
        // USER_ACTION_STATUS: {
        //   APPROVE,
        //   REJECT
        // },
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
    // gnosisAssets: {
    //   latest: {
    //     gnosisSafe: { abi: gnosisSafeAbi },
    //   },
    // },
    gnosisUtils,
    // gnosisService,
    // transactionRepository,
    eventService,
    config,
  }) => {
    const _getInputData = async () =>
      sequelize.query(
        `SELECT account.id AS accountId, account.account_address AS accountAddress, account.networkId AS networkId, transaction.id AS transactionId, transaction.metadata AS metadata, transaction.signing_data AS signingData, transaction.created_at as createdAt FROM transaction JOIN account ON transaction.account_id = account.id WHERE transaction.execution_status = '${CREATED}' AND account.is_active = 1;`,
        { type: sequelize.QueryTypes.SELECT }
      );

    const SYNC_ACCOUNT_PAST_TRANSACTIONS_LAST_RUN = 'syncAccountPastTransactionsLastRun';
    const EXPIRY_TIME = 1000 * 60 * 60 * 24 * 7; // 1 week
    const THIRTY_DAYS = 1000 * 60 * 60 * 24 * 30;
    const GET_PAST_LOGS_TOPICS = [
      [`0x23428b18acfb3ea64b08dc0c1d296ea9c09702c09083ca5272e64d115b687d23`, `0x442e715f626346e8c54381002da614f62bee8d27386535b2521ec8540898556e`],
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
          topics: GET_PAST_LOGS_TOPICS,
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

      // eslint-disable-next-line no-unused-vars
      const blockchainTransactions = await web3.fetchTransactions(fetchTransactionsRequest);
      // response:[{ transactionHash, networkId, success, receipt }]
      // eslint-disable-next-line no-unused-vars
      const blockchainTransactionReceipts = await web3.fetchTransactionReceipts(fetchTransactionsRequest);
      // end of section:2.2
      // TODO: add these to networkIdAcctAddrDetails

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
          const currentNonce = nonce - 1;
          // if txnsInHash is more than one, tag it as batch txn to decode it later
          if (txnsInHash > 1) {
            networkIdAcctAddrDetails[networkId][safeAddress].nonces.isBatch = true;
          }
          for (let i = 0; i < txnsInHash; i++) {
            networkIdAcctAddrDetails[networkId][safeAddress][blockNumber][transactionHash].nonces[currentNonce].hash = transactionHash;
          }
        });
      });
      // end of section:2.3.1

      // section:2.3.2
      // build the mapping b/w db txn with nonce to blockchain txn hash
      transactions.forEach(({ accountAddress, networkId, transactionId, metadata }) => {
        const { nonce } = metadata;
        if (!networkIdAcctAddrDetails[networkId][accountAddress].nonces[nonce]) {
          // we don't have a transaction hash for this nonce
          // we cannot process this
        } else {
          // we have a transaction hash for this nonce and can be processed
          const transactionHash = networkIdAcctAddrDetails[networkId][accountAddress].nonces[nonce].hash;

          // TODO: remove this log
          logger.info(transactionHash, transactionId);
          // we should now find out if this transaction hash is a batch transaction
          if (networkIdAcctAddrDetails[networkId][accountAddress].nonces.isBatch) {
            // this is a batch transaction
            // we should decode it and find out which transaction in the batch matches this transactionId
            // we should then mark the status of this transaction based on the status of the transaction in the batch
          } else {
            // this is not a batch transaction
            // we should mark the status of this transaction based on the status of the transaction in the blockchain
          }
        }
      });
      // end of section:2.3.2

      // NOTE: coded till here :point_up:

      // Next steps
      // if there are multiple txns in db with same nonce, we should find out which one got executed
      // which ever did not match the blockchain txn hash should be marked not executable
      // which ever matched should be marked the status based on hash

      // setting the current timestamp for the next run to continue from this timestamp
      cache.set(SYNC_ACCOUNT_PAST_TRANSACTIONS_LAST_RUN, currentTimestamp, EXPIRY_TIME);

      // abiDecoder.addABI(gnosisSafeAbi);
      //
      // const networkIdTransactionMap = _.groupBy(transactions, 'networkId');
      //
      // const networkIdAcctAddrTxnDetailsMap = {};
      // for (const [networkId, txns] of Object.entries(networkIdTransactionMap)) {
      //   networkIdAcctAddrTxnDetailsMap[networkId] = {};
      //   txns.forEach((transaction) => {
      //     const { accountAddress } = transaction;
      //     if (!networkIdAcctAddrTxnDetailsMap[networkId][accountAddress]) {
      //       networkIdAcctAddrTxnDetailsMap[networkId][accountAddress] = {
      //         transactions: [],
      //       };
      //     }
      //     networkIdAcctAddrTxnDetailsMap[networkId][accountAddress].transactions.push(transaction);
      //   });
      // }
      //
      // const getSafesNonceRequest = Object.entries(networkIdAcctAddrTxnDetailsMap)
      //   .map(([networkId, acctAddrTxnDetailsMap]) => Object.keys(acctAddrTxnDetailsMap).map((safeAddress) => ({ safeAddress, networkId })))
      //   .flat(1);
      //
      // const safesNonce = await gnosisUtils.getSafesNonce(getSafesNonceRequest);
      //
      // _removeUnprocessableTransactions({ networkIdAcctAddrTxnDetailsMap, safesNonce });
      //
      // _populateMinMaxNonce({ networkIdAcctAddrTxnDetailsMap });

      // coded until here :point-up:

      // const nonceBlockchainTransactions = await gnosisService.getTransactionsAtNonceRange({
      //   web3RpcInstance,
      //   gnosisContract,
      //   networkId,
      //   safeAddress: accountAddress,
      //   minNonce,
      //   maxNonce,
      // });
      //
      // const validatedNonceBlockchainTransactions = [];
      // let blockchainTransactions = Object.values(nonceBlockchainTransactions).flat(2);
      //
      // blockchainTransactions = (
      //   await Promise.all(
      //     blockchainTransactions
      //       .map((transaction) => {
      //         transaction.decodedData = abiDecoder.decodeMethod(transaction.input);
      //         return transaction;
      //       })
      //       .filter((transaction) => transaction.decodedData.name === 'execTransaction')
      //       .map(async (transaction) => {
      //         const [
      //           { value: to },
      //           { value },
      //           { value: data },
      //           { value: operation },
      //           { value: safeTxGas },
      //           { value: baseGas },
      //           { value: gasPrice },
      //           { value: gasToken },
      //           { value: refundReceiver },
      //           { value: signatures },
      //         ] = transaction.decodedData.params;
      //
      //         const { nonce } = transaction;
      //
      //         transaction.decodedData = {
      //           to,
      //           value,
      //           data: data || '0x',
      //           operation,
      //           safeTxGas,
      //           baseGas,
      //           gasPrice,
      //           gasToken,
      //           refundReceiver,
      //           nonce,
      //         };
      //
      //         const contractTransactionHash = await gnosisContract.methods
      //           .getTransactionHash(to, value, data || '0x', operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver, nonce)
      //           .call();
      //
      //         transaction.contractTransactionHash = contractTransactionHash;
      //         // try {
      //         //   await gnosisContract.methods.checkSignatures(contractTransactionHash, encodedTransactionData, signatures).call();
      //         // } catch (error) {
      //         //   console.log(error);
      //         //   logger.error(`nonce: ${nonce} didn't match for transaction ${transaction.hash}`);
      //         //   return null;
      //         // }
      //
      //         transaction.signatures = signatures
      //           .slice(2)
      //           .match(/.{1,130}/g)
      //           .map((signature) => ({
      //             signingAddress: web3.web3.eth.accounts.recover(contractTransactionHash, `0x${signature}`),
      //             signature,
      //           }));
      //
      //         if (validatedNonceBlockchainTransactions[nonce]) {
      //           validatedNonceBlockchainTransactions[nonce].push(transaction);
      //         } else {
      //           validatedNonceBlockchainTransactions[nonce] = [transaction];
      //         }
      //
      //         return transaction;
      //       })
      //   )
      // ).filter((transaction) => transaction !== null);
      //
      // for (const t of blockchainTransactions) {
      //   const { contractTransactionHash } = t;
      //
      //   let transactionFound = false;
      //   let transactionId;
      //   let transactionStatus;
      //
      //   const successfulTransaction = pastTransactions.find(
      //     ({
      //       metadata: {
      //         input: {
      //           [APPROVE]: { contractTransactionHash: _contractTransactionHash },
      //         },
      //       },
      //     }) => contractTransactionHash === _contractTransactionHash
      //   );
      //   if (successfulTransaction) {
      //     transactionFound = true;
      //     transactionId = successfulTransaction.id;
      //     transactionStatus = SUCCESSFUL;
      //   }
      //
      //   const failedTransaction = pastTransactions.find(
      //     ({
      //       metadata: {
      //         input: {
      //           [REJECT]: { contractTransactionHash: _contractTransactionHash },
      //         },
      //       },
      //     }) => contractTransactionHash === _contractTransactionHash
      //   );
      //   if (failedTransaction) {
      //     transactionFound = true;
      //     transactionId = failedTransaction.id;
      //     transactionStatus = REJECTED;
      //   }
      //   if (transactionFound) {
      //     logger.info(`Update transaction ${transactionId} to ${transactionStatus} with hash ${t.hash}`);
      //     // TODO: fix this
      //     // const transactionFee = await transactionUtilService.calculateTransactionFee(networkId, t.hash);
      //     await transactionRepository.update(
      //       { executionStatus: transactionStatus, executedAt: new Date(t.timestamp * 1000), transactionHash: t.hash },
      //       transactionId
      //     );
      //   }
      //
      //   // TODO: process transaction logs for swap transaction to get exact value using decodedLogs
      // }
      //
      // await Promise.all(
      //   pendingTransactions.map((transaction) => {
      //     if (validatedNonceBlockchainTransactions[transaction.metadata.input[APPROVE].nonce]) {
      //       return transactionRepository.update({ status: NOT_EXECUTABLE }, transaction.id);
      //     }
      //     return Promise.resolve();
      //   })
      // );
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
