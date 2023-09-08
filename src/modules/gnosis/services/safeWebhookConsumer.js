const { define } = require('src/containerHelper');

module.exports = define(
  'safeWebhookConsumer',
  ({
    awsService,
    config,
    constants,
    logger,
    accountRepository,
    safeExternalTransactionProcessor,
    safePendingTransactionProcessor,
    safeExecutedTransactionProcessor,
  }) => {
    const process = async (data) => {
      const { address, chainId, type, safeTxHash, txHash } = data;
      logger.info(`Polling message from gnosis-webhook-queue:: ${JSON.stringify(data)}`);

      const networkId = parseInt(chainId, 10);

      if (!constants.networkIds[constants.networkTypes.EVM].includes(networkId)) {
        logger.info(`networkId ${networkId} is not supported`);
        return;
      }

      const account = await accountRepository.findBy(['id'], { accountAddress: address, networkId });
      if (!account) {
        logger.info(`account ${address} is not registered`);
        return;
      }

      const accountId = account.id;

      switch (type) {
        case 'EXECUTED_MULTISIG_TRANSACTION': {
          await safeExecutedTransactionProcessor.process({ accountId, networkId, address, safeTxHash, txHash });
          break;
        }
        case 'NEW_CONFIRMATION':
        case 'PENDING_MULTISIG_TRANSACTION': {
          await safePendingTransactionProcessor.process({ accountId, networkId, address, safeTxHash });
          break;
        }
        case 'MESSAGE_CREATED':
        case 'MESSAGE_CONFIRMATION': {
          // TODO: implement this
          break;
        }
        case 'INCOMING_ETHER':
        case 'INCOMING_TOKEN':
        case 'OUTGOING_TOKEN': {
          await safeExternalTransactionProcessor.process({ accountId, networkId, address, txHash });
          break;
        }
        default: {
          break;
        }
      }
    };

    const init = () => {
      awsService.registerSQSPolling({
        queueUrl: config.gnosis.webhook.liveQueueUrl,
        callback: process,
      });
      awsService.registerSQSPolling({
        queueUrl: config.gnosis.webhook.historicQueueUrl,
        callback: process,
      });
    };

    return {
      init,
    };
  }
);
