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
      const { accountAddress } = data;
      const account = await accountService.findAccountByAccountAddress(accountAddress);
      if (!account) {
        logger.error('Account not found');
        return;
      }
      const { networkId, id: accountId } = account.get({ plain: true });
      const networkTokens = await networkTokenService.getTokenMapByNetworkId(networkId);
      const { transactionTransformerList: transactionHistory } = await zapperApiIntegrationService.getTransactionHistory(
        accountAddress,
        networkId,
        networkTokens
      );
      const hashList = transactionHistory.map((transactionItem) => transactionItem.transactionHash);
      logger.info(`Pulling past transactions from zapper for accountAddress :: ${accountAddress}`);
      const transactionHashes = await transactionUtilService.getAllTransactionHash(hashList, accountId);
      for (const transactionItem of transactionHistory) {
        const { input } = transactionItem;
        delete transactionItem.input;
        if (transactionHashes.includes(transactionItem.transactionHash)) {
          logger.info(`Transaction Hash already captured :: ${transactionItem.transactionHash}`);
          // zapper is marking blockchain wrong transactions, need to update transaction direction.
          // TODO: to be removed
          // if (input === 'deprecated') {
          //   await transactionRepository.updateByTransactionHash(
          //     { direction: transactionItem.direction, transactionType: transactionItem.direction },
          //     transactionItem.transactionHash
          //   );
          // }
          continue;
        }
        logger.info(`Transaction obj for transaction hash :: ${transactionItem.transactionHash} is ${JSON.stringify(transactionItem)}`);
        transactionItem.accountId = accountId;
        let { transactionOperations } = transactionItem;
        const transactionObj = omit(['transactionOperations'], transactionItem);
        const txnExists = await transactionRepository.findBy(['id'], { transactionHash: transactionObj.transactionHash, accountId });
        // const hashLogExist = await transactionHashLogRepository.findBy(['id'], { transactionHash: transactionObj.transactionHash, accountId });
        await transaction(async () => {
          try {
            // TODO in else if direction is chnaged for same hash then update the direction. @kamlesh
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

    const pullTransactionHistoryBySafeAddress = async ({ accountAddress }) => {
      logger.info(`Pulling past transactions from zapper for accountAddress :: ${accountAddress}`);
      await eventService.publishAppEvent(events.PULL_PAST_TRANSACTIONS, { accountAddress });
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
