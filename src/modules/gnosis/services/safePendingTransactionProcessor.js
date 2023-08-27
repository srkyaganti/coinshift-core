const { define } = require('src/containerHelper');
const _ = require('lodash');

/**
 * This is a subset of module:: webhookConsumer
 * This modules is responsible for processing off chain txn changes i.e., creating off chain txns, adding signatures to off chain txns, etc.
 */
module.exports = define(
  'safePendingTransactionProcessor',
  ({
    config,
    constants,
    gnosisApiTransactionsService,
    web3,
    transactionRepository,
    transactionUtilService,
    date,
    gnosisUtils,
    transactionDecorator: { transaction: dbTransactionHook },
  }) => {
    const process = async ({ accountId, networkId, address, safeTxHash, txHash }) => {
      const safeMultiSigTxns = (
        await gnosisApiTransactionsService.getMultiSigTransactions({
          networkId,
          safeAddress: address,
          filters: {
            transaction_hash: txHash,
          },
          limit: 1,
        })
      )
        .filter(({ safe }) => safe === address)
        // we only want to process pending transactions using this processor
        .filter(({ isExecuted }) => !isExecuted);

      if (safeMultiSigTxns.length === 0) {
        // there are no transactions to be processed
        return;
      }

      // From henceforth, we are only dealing with pending safe transactions
      // the required operations are to either create a transaction or update the transaction with user actions

      // If the transaction already exists in our db, we skip it
      const dbTxns = await transactionRepository.findAllBy(['id'], { accountId, transactionHash: txHash }, { raw: true });
      if (dbTxns.length > 0) {
        return;
      }

      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(txHash);

      // if external transaction failed, there is no need to add it to our db
      if (!transactionReceipt || transactionReceipt.status === false) {
        return;
      }

      // If the transaction is not present in our db, we create it
      await createTransaction({ accountId, networkId, transactionReceipt });
    };

    return {
      process,
    };
  }
);
