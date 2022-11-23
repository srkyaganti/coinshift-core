const { define } = require('src/containerHelper');
const _ = require('lodash');
const abiDecoder = require('abi-decoder');

module.exports = define(
  'gnosisOnchainSyncService',
  ({
    transactionUtilService,
    logger,
    sequelize: { sequelize },
    constants: {
      TRANSACTION: {
        USER_ACTION_STATUS: { APPROVE, REJECT },
        EXECUTION_STATUS: { CREATED, NOT_EXECUTABLE, REJECTED, SUCCESSFUL },
      },
      events,
    },
    web3,
    lock,
    config: { networks },
    gnosisAssets: {
      latest: {
        gnosisSafe: { abi: gnosisSafeAbi },
      },
    },
    gnosisService,
    transactionRepository,
    eventService,
  }) => {
    const _getAccountsWithIds = async (accountIds) =>
      sequelize.query(
        `SELECT id, account_address as accountAddress, network_id as networkId FROM account WHERE id in ('${accountIds.join(
          "', '"
        )}') and is_active = 1;`,
        {
          type: sequelize.QueryTypes.SELECT,
        }
      );

    const getPendingTransactions = async () =>
      sequelize.query(
        `SELECT id, account_id as accountId, metadata, signing_data as signingData FROM transaction WHERE execution_status = '${CREATED}';`,
        { type: sequelize.QueryTypes.SELECT }
      );

    const syncAccountPastTransactions = async ({ data: eventData }) => {
      // abiDecoder.addABI(gnosisSafeAbi);
      //
      // const pendingTransactions = await getPendingTransactions();
      // const accountIdTransactionMap = _.groupBy(pendingTransactions, 'accountId');
      // const { id, accountAddress, networkId } = eventData;
      //
      // const transactions = accountIdTransactionMap[id];
      //
      // if (!transactions) {
      //   return;
      // }
      //
      // const web3RpcInstance = web3.getRpcWeb3Instance(networks[networkId]?.networkRpcUrl);
      // const gnosisContract = new web3RpcInstance.eth.Contract(gnosisSafeAbi, accountAddress);
      // const blockChainNonce = await gnosisContract.methods.nonce().call();
      //
      // const pastTransactions = transactions.filter(
      //   ({
      //     metadata: {
      //       input: {
      //         [APPROVE]: { nonce },
      //       },
      //     },
      //   }) => nonce < blockChainNonce
      // );
      //
      // if (pastTransactions.length === 0) {
      //   return;
      // }
      //
      // const minNonce = pastTransactions.reduce(
      //   (
      //     min,
      //     {
      //       metadata: {
      //         input: {
      //           [APPROVE]: { nonce },
      //         },
      //       },
      //     }
      //   ) => Math.min(min, nonce),
      //   Number.MAX_SAFE_INTEGER
      // );
      //
      // const maxNonce = pastTransactions.reduce((max, transaction) => Math.max(max, transaction?.metadata?.input?.[APPROVE]?.nonce), 0);
      //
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
      //
      // logger.info(`Past transactions synced successfully`);
    };

    const syncPastTransactions = async () => {
      const pendingTransactions = await getPendingTransactions();

      const accountIdTransactionMap = _.groupBy(pendingTransactions, 'accountId');

      const accountIds = Object.keys(accountIdTransactionMap);

      if (accountIds.length) {
        const accounts = await _getAccountsWithIds(accountIds);

        for (const { id, accountAddress, networkId } of accounts) {
          try {
            const redisLock = await lock.constructRedisLock();
            await lock.lockResource(redisLock, `${accountAddress}_${networkId}_GNOSIS_PAST_TRANSACTION_SYNC`, 1000 * 60 * 2);
            await eventService.publishAppEvent([events.GNOSIS_MIGRATION.PAST_TRANSACTION], {
              id,
              accountAddress,
              networkId,
            });
          } catch (error) {
            return;
          }
        }
      }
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
