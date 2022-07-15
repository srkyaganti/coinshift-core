const { omit } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define(
  'transactionHistoryService',
  ({
    accountService,
    transactionDecorator: { transaction },
    transactionRepository,
    transactionOperationRepository,
    logger,
    zapperApiIntegrationService,
    transactionUtilService,
    networkTokenService,
    eventService,
    constants: { events },
  }) => {
    const pullTransactionHistoryBySafeAddressEventHandler = async ({ data }) => {
      const { accountAddress, networkId } = data;
      const account = await accountService.findAccountByAccountAddressAndNetworkId(accountAddress, networkId);
      if (!account) {
        logger.error('Account not found');
        return;
      }
      const { id: accountId } = account.get({ plain: true });
      const networkTokens = await networkTokenService.getTokenMapByNetworkId(networkId);
      const { transactionTransformerList: transactionHistory } = await zapperApiIntegrationService.getTransactionHistory(
        accountAddress,
        networkId,
        networkTokens
      );
      const hashList = transactionHistory.map((transactionItem) => transactionItem.transactionHash);
      const transactionHashes = await transactionUtilService.getAllTransactionHash(hashList, accountId);
      for (const transactionItem of transactionHistory) {
        delete transactionItem.input;
        let { transactionOperations } = transactionItem;
        if (transactionHashes.includes(transactionItem.transactionHash)) {
          logger.info(`Transaction Hash already captured :: ${transactionItem.transactionHash}`);
          // update transaction operation table, get all operations
          const coinshiftTransaction = await transactionRepository.findTransactionOperationsInfoByTransactionHash(transactionItem.transactionHash);
          const operationUpdatedData = [];
          if (coinshiftTransaction) {
            const { metadata, transaction_operations: operations } = coinshiftTransaction;
            await transactionRepository.update({ metadata }, coinshiftTransaction.id);
            for (let coinshiftTransactionOperation of operations) {
              coinshiftTransactionOperation = coinshiftTransactionOperation.get({ plain: true });
              for (const [index, transactionOperation] of transactionOperations.entries()) {
                if (
                  transactionOperation &&
                  coinshiftTransactionOperation.details.token.address === transactionOperation.details.token.address &&
                  coinshiftTransactionOperation.type === transactionOperation.type &&
                  coinshiftTransactionOperation.details.amount === transactionOperation.details.amount
                ) {
                  delete transactionOperations[index];
                  coinshiftTransactionOperation.details.to = transactionOperation.details.to;
                  operationUpdatedData.push({ id: coinshiftTransactionOperation.id, details: coinshiftTransactionOperation.details });
                  break;
                }
              }
            }
          }
          operationUpdatedData.length > 0 &&
            (await Promise.all(
              operationUpdatedData.map((operation) => transactionOperationRepository.update({ details: operation.details }, operation.id))
            ));
          continue;
        }
        logger.info(`Transaction obj for transaction hash :: ${transactionItem.transactionHash} is ${JSON.stringify(transactionItem)}`);
        transactionItem.accountId = accountId;
        const transactionObj = omit(['transactionOperations'], transactionItem);
        const txnExists = await transactionRepository.findBy(['id'], { transactionHash: transactionObj.transactionHash, accountId });
        await transaction(async () => {
          try {
            if (!txnExists) {
              const transactionCreated = await transactionRepository.create(transactionObj);
              transactionOperations = transactionOperations.map((transactionOperation) => ({
                ...transactionOperation,
                transactionId: transactionCreated.id,
              }));
              await transactionOperationRepository.bulkCreate(transactionOperations);
            }
          } catch (error) {
            logger.error(`Error while capturing transaction hash for ${transactionObj.transactionHash}`, error);
          }
        })();
      }
    };

    const pullTransactionHistoryBySafeAddress = async ({ accountAddress, networkId }) => {
      logger.info(`Pulling past transactions from zapper for accountAddress :: ${accountAddress} with networkId :: ${networkId}`);
      await eventService.publishAppEvent(events.PULL_PAST_TRANSACTIONS, { accountAddress, networkId });
    };

    return {
      pullTransactionHistoryBySafeAddressEventHandler: eventService.subscribeToAppEvent(
        [events.PULL_PAST_TRANSACTIONS],
        pullTransactionHistoryBySafeAddressEventHandler
      ),
      pullTransactionHistoryBySafeAddress,
    };
  }
);
