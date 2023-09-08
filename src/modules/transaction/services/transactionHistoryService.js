const { define } = require('src/containerHelper');
const _ = require('lodash');

module.exports = define(
  'transactionHistoryService',
  ({ eventService, constants: { events }, constants, logger, gnosisApiTransactionsService, gnosisAssets, config, awsService, web3 }) => {
    const NON_MULTISIG_TXN_TYPES = ['MODULE_TRANSACTION', 'ETHEREUM_TRANSACTION'];
    const MULTISIG_TXN_TYPES = 'MULTISIG_TRANSACTION';
    const GNOSIS_EXECUTION_TOPICS = [constants.gnosis.EXECUTION_FAILURE_TOPIC, constants.gnosis.EXECUTION_SUCCESS_TOPIC];

    const getTxHashesNonce = async ({ web3RpcInstance, safeAddress, minNonce, currentBlockNumber, currentNonce }) => {
      try {
        let logs = [];

        let blockNumber = currentBlockNumber;

        // eslint-disable-next-line no-constant-condition
        while (true) {
          const getPastLogsOptions = {
            fromBlock: blockNumber - 10_000,
            toBlock: blockNumber,
            address: safeAddress,
            topics: [GNOSIS_EXECUTION_TOPICS],
          };

          logger.info(`getPastLogsOptions :: ${JSON.stringify(getPastLogsOptions)}`);

          logs.push(...(await web3RpcInstance.eth.getPastLogs(getPastLogsOptions)));
          logger.info(`logs :: ${logs.length}`);
          logger.info(`${currentNonce} - ${logs.length} - ${minNonce}`);
          logs = _.uniqBy(logs, (log) => `${log.blockNumber}_${log.transactionIndex}_${log.logIndex}`);
          if (currentNonce - logs.length <= minNonce) {
            break;
          }
          blockNumber -= 10_000; // TODO: verify this
        }

        const sortedLogs = _.reverse(_.sortBy(logs, ['blockNumber', 'transactionIndex', 'logIndex']));

        return sortedLogs.map((log, index) => ({
          txHash: log.transactionHash,
          safeTxHash: log.topics[1] ? log.topics[1] : log.data.slice(0, 66),
          nonce: currentNonce - index - 1,
        }));
      } catch (error) {
        console.error(`Failed to get txHashesNonce for safe ${safeAddress}`, error);
        throw error;
      }
    };

    const pullTransactionHistoryUsingSafeApi = async ({ data: { accountAddress: safeAddress, networkId } }) => {
      try {
        const transactions = await gnosisApiTransactionsService.getAllTransactions({ networkId, safeAddress });

        logger.info(`Found ${transactions.length} transactions for networkId ${networkId}, safe ${safeAddress}`);

        const nonMultisigTransctions = transactions.filter((transaction) => NON_MULTISIG_TXN_TYPES.includes(transaction.txType));
        const incomingTxnEvents = nonMultisigTransctions.map((incomingTransaction) => ({
          address: safeAddress,
          type: 'INCOMING_TOKEN',
          txHash: incomingTransaction.transactionHash ?? incomingTransaction.txHash,
          chainId: `${networkId}`,
        }));
        logger.info(`Found ${incomingTxnEvents.length} incoming transactions for networkId ${networkId}, safe ${safeAddress}`);
        await awsService.sendMessagesToQueue({
          queueUrl: config.gnosis.webhook.historicQueueUrl,
          messages: incomingTxnEvents,
        });

        const multisigTransactions = transactions.filter((transaction) => MULTISIG_TXN_TYPES === transaction.txType);
        logger.info(`Found ${multisigTransactions.length} multisig transactions for networkId ${networkId}, safe ${safeAddress}`);

        if (multisigTransactions.length === 0) {
          return;
        }

        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        const currentBlockNumber = await web3RpcInstance.eth.getBlockNumber();
        const contract = new web3RpcInstance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, safeAddress);
        const currentNonce = await contract.methods.nonce().call({}, currentBlockNumber);
        logger.info(`Current nonce for safe ${safeAddress} is ${currentNonce}`);

        const pendingTxs = multisigTransactions.filter((multisigTransaction) => multisigTransaction.nonce >= currentNonce);
        const pendingTxEvents = pendingTxs.map((pendingTx) => ({
          address: safeAddress,
          type: 'NEW_CONFIRMATION',
          safeTxHash: pendingTx.safeTxHash,
          chainId: `${networkId}`,
        }));
        logger.info(`Found ${pendingTxEvents.length} pending transactions for networkId ${networkId}, safe ${safeAddress}`);
        await awsService.sendMessagesToQueue({
          queueUrl: config.gnosis.webhook.historicQueueUrl,
          messages: pendingTxEvents,
        });

        const executedTxs = multisigTransactions.filter((multisigTransaction) => multisigTransaction.nonce < currentNonce);
        logger.info(`Found ${executedTxs.length} executed transactions for networkId ${networkId}, safe ${safeAddress}`);
        const minNonce = executedTxs.reduce((min, multisigTransaction) => Math.min(min, multisigTransaction.nonce), Number.MAX_SAFE_INTEGER);
        logger.info(`Min nonce for safe ${safeAddress} is ${minNonce}`);

        const txHashesNonce = await getTxHashesNonce({
          web3RpcInstance,
          safeAddress,
          minNonce,
          currentBlockNumber,
          currentNonce,
        });
        logger.info(`Found ${txHashesNonce.length} txHashesNonce for safe ${safeAddress} :: ${JSON.stringify(txHashesNonce)}`);

        const executedSafeTxHashes = txHashesNonce.map((txHashNonce) => txHashNonce.safeTxHash);

        const invalidExecutedTxs = executedTxs.filter((multisigTransaction) => !executedSafeTxHashes.includes(multisigTransaction.safeTxHash));
        if (invalidExecutedTxs.length > 0) {
          logger.info(`Invalid executed transactions found for safe ${safeAddress} :: ${JSON.stringify(invalidExecutedTxs)}`);
        }

        // TODO: this has to be fixed
        const executedTxEvents = txHashesNonce.map(({ safeTxHash, txHash }) => ({
          address: safeAddress,
          type: 'EXECUTED_MULTISIG_TRANSACTION',
          safeTxHash,
          txHash,
          chainId: `${networkId}`,
        }));
        await awsService.sendMessagesToQueue({
          queueUrl: config.gnosis.webhook.historicQueueUrl,
          messages: executedTxEvents,
        });
      } catch (error) {
        console.trace(error);
        // TODO: throw this error to retry
      }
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
