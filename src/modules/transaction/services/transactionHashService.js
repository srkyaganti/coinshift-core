const { define } = require('src/containerHelper');

module.exports = define(
  'transactionHashService',
  ({
    CustomError,
    constants: { RUNTIME_ERROR, events },
    logger,
    web3Listener,
    config,
    web3,
    eventService,
    accountService,
    transactionEntityActionLogService,
  }) => {
    const captureTransactionAction = async ({ data }) => {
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
      console.log(data);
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
        await eventService.publishAppEvent(events.CAPTURE_ACCOUNT_TOKEN_BALANCE, accountTokenBalanceBody);
      }
    };

    return {
      captureTransactionAction,
      captureTransactionActionEventHandler: eventService.subscribeToAppEvent([events.CAPTURE_ACCOUNT_TRANSACTION_HASH], captureTransactionAction),
      captureReceiptByTransactionHash: captureReceiptByTransactionHashHandler,
      captureReceiptByTransactionHashHandler: eventService.subscribeToAppEvent(
        [events.CAPTURE_ACCOUNT_ADDRESS],
        captureReceiptByTransactionHashHandler
      ),
    };
  }
);
