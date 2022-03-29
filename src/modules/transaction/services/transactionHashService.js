const { define } = require('src/containerHelper');

module.exports = define(
  'transactionHashService',
  ({
    CustomError,
    constants: { RUNTIME_ERROR, events, TRANSACTION },
    logger,
    web3Listener,
    config,
    web3,
    eventService,
    accountService,
    transactionEntityActionLogService,
    transactionRepository,
  }) => {
    const captureTransactionAccountAddress = async ({ data }) => {
      const { transactionHash, entityId } = data;
      const transactionAction = await transactionEntityActionLogService.findTransactionActionById(entityId);
      // TODO: validate callData with our callData
      if (!transactionAction) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Sorry, you cant play with our apis');
      }
      if (transactionAction.entityType === 'ACCOUNT') {
        await accountService.captureTransactionHash({ data: { id: entityId, transactionHash } });
        await transactionEntityActionLogService.executeTransactionAction(entityId);
        const accountAddressBody = { entityType: transactionAction.entityType, entityId, transactionHash, callData: transactionAction.callData };
        await eventService.publishAppEvent(events.CAPTURE_ACCOUNT_ADDRESS, accountAddressBody);
      }
    };

    const captureReceiptByTransactionHashHandler = async ({ data }) => {
      const { entityType, entityId, transactionHash, callData } = data;
      logger.info(`Collect receipt for transaction hash ${transactionHash} for entityId ${entityId} of entityType ${entityType}`);
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[callData.defaultSigningStrategy.defaultAction.networkId].networkRpcUrl);
      const response = await web3Listener.getTransactionReceiptMined({ transactionHash, web3RpcInstance, timeout: 20000 });
      logger.info(`Account Address for entityId :: ${entityId} is ${JSON.stringify(response)}`);
      const accountAddress = response?.logs[0].address;
      await accountService.addAccountAddress({ accountAddress, transactionHash });
      await transactionEntityActionLogService.completeTransactionAction(entityId);
      // Exceptional use cases
      if (entityType === 'ACCOUNT') {
        const accountTokenBalanceBody = { accounts: [accountAddress], networkType: 'evm' };
        await eventService.publishAppEvent(events.PULL_ACCOUNT_TOKEN_BALANCE, accountTokenBalanceBody);
      }
    };

    const captureTransactionHash = async ({ data }) => {
      const { transactionId, transactionHash, networkId } = data;
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const response = await web3Listener.getTransactionReceiptMined({ transactionHash, web3RpcInstance, timeout: 20000 });
      logger.info(`transaction hash response for transactionId :: ${transactionId} is ${JSON.stringify(response)}`);
      const updateTransactionData = { executionStatus: TRANSACTION.EXECUTION_STATUS.SUCCESSFUL, transactionHash };
      await transactionRepository.update(updateTransactionData, transactionId);
    };

    return {
      captureTransactionAccountAddress,
      captureTransactionActionEventHandler: eventService.subscribeToAppEvent(
        [events.CAPTURE_ACCOUNT_TRANSACTION_HASH],
        captureTransactionAccountAddress
      ),
      captureReceiptByTransactionHash: captureReceiptByTransactionHashHandler,
      captureReceiptByTransactionHashHandler: eventService.subscribeToAppEvent(
        [events.CAPTURE_ACCOUNT_ADDRESS],
        captureReceiptByTransactionHashHandler
      ),
      captureTransactionHashEventHandler: eventService.subscribeToAppEvent([events.CAPTURE_TRANSACTION_HASH], captureTransactionHash),
    };
  }
);
