const { define } = require('src/containerHelper');

module.exports = define(
  'transactionHistoryService',
  ({ eventService, constants: { events }, gnosisApiTransactionsService, gnosisAssets, config, awsService, web3 }) => {
    const NON_MULTISIG_TXN_TYPES = ['MODULE_TRANSACTION', 'ETHEREUM_TRANSACTION'];
    const MULTISIG_TXN_TYPES = 'MULTISIG_TRANSACTION';

    const pullTransactionHistoryUsingSafeApi = async ({ data: { accountAddress: safeAddress, networkId } }) => {
      const transactions = await gnosisApiTransactionsService.getAllTransactions({ networkId, safeAddress });

      const nonMultisigTransctions = transactions.filter((transaction) => NON_MULTISIG_TXN_TYPES.includes(transaction.txType));
      const incomingTxnEvents = nonMultisigTransctions.map((incomingTransaction) => ({
        address: safeAddress,
        type: 'INCOMING_TOKEN',
        txHash: incomingTransaction.transactionHash,
        chainId: `${networkId}`,
      }));
      await awsService.sendMessagesToQueue({
        queueUrl: config.gnosis.webhook.queueUrl,
        messages: incomingTxnEvents,
      });

      const multisigTransactions = transactions.filter((transaction) => MULTISIG_TXN_TYPES === transaction.txType);

      if (multisigTransactions.length === 0) {
        return;
      }

      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const contract = new web3RpcInstance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, safeAddress);
      const nonce = await contract.methods.nonce().call();

      const pendingTxs = multisigTransactions.filter((multisigTransaction) => multisigTransaction.nonce >= nonce);
      const pendingTxEvents = pendingTxs.map((pendingTx) => ({
        address: safeAddress,
        type: 'NEW_CONFIRMATION',
        safeTxHash: pendingTx.safeTxHash,
        chainId: `${networkId}`,
      }));
      await awsService.sendMessagesToQueue({
        queueUrl: config.gnosis.webhook.queueUrl,
        messages: pendingTxEvents,
      });

      const executedTxs = multisigTransactions.filter((multisigTransaction) => multisigTransaction.nonce < nonce);
      const minNonce = executedTxs.reduce((min, multisigTransaction) => Math.min(min, multisigTransaction.nonce), 0);
      const maxNonce = executedTxs.reduce((max, multisigTransaction) => Math.max(max, multisigTransaction.nonce), Number.MAX_SAFE_INTEGER);
      // find transaction hashes for all nonces between min and max

      // TODO: this has to be fixed
      const executedTxEvents = executedTxs.map((multisigTransaction) => ({
        address: safeAddress,
        type: 'EXECUTED_MULTISIG_TRANSACTION',
        safeTxHash: multisigTransaction.safeTxHash,
        // how to get transaction hash?
        txHash: multisigTransaction.transactionHash,
        chainId: `${networkId}`,
      }));
      await awsService.sendMessagesToQueue({
        queueUrl: config.gnosis.webhook.queueUrl,
        messages: executedTxEvents,
      });
    };
    const pullTransactionHistoryBySafeAddress = async ({ accountAddress, networkId }) =>
      eventService.publishAppEvent(events.PULL_PAST_TRANSACTIONS, {
        accountAddress,
        networkId,
      });

    return {
      pullTransactionHistoryBySafeAddressEventHandler: eventService.subscribeToAppEvent(
        [events.PULL_PAST_TRANSACTIONS],
        pullTransactionHistoryUsingSafeApi
      ),
      pullTransactionHistoryBySafeAddress,
    };
  }
);
