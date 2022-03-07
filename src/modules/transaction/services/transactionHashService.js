const { define } = require('src/containerHelper');

module.exports = define(
  'transactionHashService',
  ({ CustomError, constants: { RUNTIME_ERROR }, logger, web3Listener, accountService, transactionActionService }) => {
    const captureTransactionAction = async ({ entityId, data }) => {
      const { transactionHash } = data;
      const transactionAction = await transactionActionService.findTransactionActionById(entityId);
      // TODO: validate callData with our callData
      if (!transactionAction) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Sorry, you cant play with our apis');
      }
      if (transactionAction.entityType === 'ACCOUNT') {
        logger.info(`Capturing transactio hash ${transactionHash} for entityId ${entityId} of entityType ACCOUNT`);
        // web3Listener.getTransactionReceiptMined();
        await accountService.captureTransactionHash({ data: { id: entityId, transactionHash } });
      }
    };
    return { captureTransactionAction };
  }
);
