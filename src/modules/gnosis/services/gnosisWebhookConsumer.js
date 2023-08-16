const { define } = require('src/containerHelper');

module.exports = define(
  'gnosisWebhookConsumer',
  ({ awsService, config, constants, logger, gnosisApiTransactionsService, web3, accountRepository, transactionRepository }) => {
    const process = async (data) => {
      const { address, chainId, type, safeTxHash, txHash } = data;

      const networkId = parseInt(chainId, 10);

      if (!constants.networkIds.includes(networkId)) {
        logger.info(`networkId ${networkId} is not supported`);
        return;
      }

      const account = await accountRepository.findBy(['id'], { address, networkId });
      if (!account) {
        logger.info(`account ${address} is not registered`);
        return;
      }

      if (txHash) {
        // on chain txn
        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(txHash);
        if (!transactionReceipt) {
          logger.info(`transactionReceipt not found for txHash ${txHash}`);
          return;
        }

        // if batch transaction
        // - split into individual transactions
        // - get nonce for each transaction
        // - process each transaction
        // else
        // - get nonce for transaction
        // - process transaction

        const isBatchTransaction = transactionReceipt.logs.some(
          (log) => log.address === address && log.topics[0] === '0x442e715f626346e8c54381002da614f62bee8d27386535b2521ec8540898556e'
        );
      } else {
        // off chain txn. It is assumed that safeTxHash is present
        // if exists
        // - update user actions
        // else
        // - create transaction with user actions
      }
    };

    const init = () =>
      awsService.registerSQSPolling({
        queueUrl: config.gnosis.webhook.queueUrl,
        callback: process,
      });

    return {
      init,
    };
  }
);
