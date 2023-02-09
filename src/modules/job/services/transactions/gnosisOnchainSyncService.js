const { define } = require('src/containerHelper');
const _ = require('lodash');
const abiDecoder = require('abi-decoder');

module.exports = define(
  'gnosisOnchainSyncService',
  ({
    // logger,
    sequelize: { sequelize },
    constants: {
      TRANSACTION: {
        USER_ACTION_STATUS: {
          APPROVE,
          // REJECT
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
    // web3,
    gnosisAssets: {
      latest: {
        gnosisSafe: { abi: gnosisSafeAbi },
      },
    },
    gnosisUtils,
    // gnosisService,
    // transactionRepository,
    eventService,
  }) => {
    const _getInputData = async () =>
      sequelize.query(
        `SELECT account.id AS accountId, account.account_address AS accountAddress, account.networkId AS networkId, transaction.id AS transactionId, transaction.metadata AS metadata, transaction.signing_data AS signingData FROM transaction JOIN account ON transaction.account_id = account.id WHERE transaction.execution_status = '${CREATED}' AND account.is_active = 1;`,
        { type: sequelize.QueryTypes.SELECT }
      );

    const _removeUnprocessableTransactions = ({ networkIdAcctAddrTxnsMap, safesNonce }) => {
      Object.entries(networkIdAcctAddrTxnsMap).forEach(([networkId, accountAddressTransactionMap]) => {
        Object.entries(accountAddressTransactionMap).forEach(([accountAddress, txnDetails]) => {
          const safeNonce = safesNonce?.[networkId]?.[accountAddress];
          if (!safeNonce) {
            delete accountAddressTransactionMap[accountAddress];
          } else {
            const processableTransactions = txnDetails.transactions.filter(
              ({
                metadata: {
                  input: {
                    [APPROVE]: { nonce },
                  },
                },
              }) => nonce < safeNonce
            );

            if (processableTransactions.length === 0) {
              delete accountAddressTransactionMap[accountAddress];
            } else {
              accountAddressTransactionMap[accountAddress].transactions = processableTransactions;
            }
          }
        });
      });
    };

    const _populateMinMaxNonce = ({ networkIdAcctAddrTxnsMap }) => {
      Object.values(networkIdAcctAddrTxnsMap).forEach((acctAddrTxnDetailsMap) => {
        Object.entries(acctAddrTxnDetailsMap).forEach(([acctAddr, txnDetails]) => {
          const minNonce = txnDetails.transactions.reduce(
            (
              min,
              {
                metadata: {
                  input: {
                    [APPROVE]: { nonce },
                  },
                },
              }
            ) => Math.min(min, nonce),
            Number.MAX_SAFE_INTEGER
          );

          const maxNonce = txnDetails.transactions.reduce((max, transaction) => Math.max(max, transaction?.metadata?.input?.[APPROVE]?.nonce), 0);

          acctAddrTxnDetailsMap[acctAddr].minNonce = minNonce;
          acctAddrTxnDetailsMap[acctAddr].maxNonce = maxNonce;
        });
      });
    };

    const syncAccountPastTransactions = async ({ data: transactions }) => {
      abiDecoder.addABI(gnosisSafeAbi);

      const networkIdTransactionMap = _.groupBy(transactions, 'networkId');

      const networkIdAcctAddrTxnDetailsMap = {};
      for (const [networkId, txns] of Object.entries(networkIdTransactionMap)) {
        networkIdAcctAddrTxnDetailsMap[networkId] = {};
        txns.forEach((transaction) => {
          const { accountAddress } = transaction;
          if (!networkIdAcctAddrTxnDetailsMap[networkId][accountAddress]) {
            networkIdAcctAddrTxnDetailsMap[networkId][accountAddress] = {
              transactions: [],
            };
          }
          networkIdAcctAddrTxnDetailsMap[networkId][accountAddress].transactions.push(transaction);
        });
      }

      const getSafesNonceRequest = Object.entries(networkIdAcctAddrTxnDetailsMap)
        .map(([networkId, acctAddrTxnDetailsMap]) => Object.keys(acctAddrTxnDetailsMap).map((safeAddress) => ({ safeAddress, networkId })))
        .flat(1);

      const safesNonce = await gnosisUtils.getSafesNonce(getSafesNonceRequest);

      _removeUnprocessableTransactions({ networkIdAcctAddrTxnDetailsMap, safesNonce });

      _populateMinMaxNonce({ networkIdAcctAddrTxnDetailsMap });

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
