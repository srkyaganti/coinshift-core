const { omit } = require('ramda');
const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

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
    superfluidTransactionService,
    constants: { events, TRANSACTION },
    superTokenService,
    streamPayoutRepository,
  }) => {
    const _getTransactionHistoryFactory = async ({ accountAddress, networkId, networkTokens, superTokens, type }) => {
      switch (type) {
        case TRANSACTION.ORIGIN.SUPERFLUID: {
          const uniqueTransaction = new Map();
          const superFluidTransactions = await superfluidTransactionService.getTransactionHistory(accountAddress, networkId, superTokens);
          for (const superfluidTransaction of superFluidTransactions.transactionTransformerList) {
            if (!uniqueTransaction.has(superfluidTransaction.transactionHash)) {
              uniqueTransaction.set(superfluidTransaction.transactionHash, superfluidTransaction);
            } else {
              const transactionObj = uniqueTransaction.get(superfluidTransaction.transactionHash);
              if (transactionObj) {
                transactionObj.transactionOperations.push(...superfluidTransaction.transactionOperations);
                uniqueTransaction.set(superfluidTransaction.transactionHash, transactionObj);
              }
            }
          }
          return Array.from(uniqueTransaction.values());
        }
        default: {
          const zapperTransactions = await zapperApiIntegrationService.getTransactionHistory(accountAddress, networkId, networkTokens);
          return zapperTransactions.transactionTransformerList.flat(2);
        }
      }
    };

    const pullTransactionHistoryBySafeAddressEventHandler = async ({ data }) => {
      const { accountAddress, networkId, type } = data;
      const account = await accountService.findAccountByAccountAddressAndNetworkId(accountAddress, networkId);
      if (!account) {
        logger.error('Account not found');
        return;
      }
      const { id: accountId } = account.get({ plain: true });
      const networkTokens = await networkTokenService.getTokenMapByNetworkId(networkId);
      const superTokens = await superTokenService.getSuperTokenMapByNetworkId({ networkId });
      const transactionHistory = await _getTransactionHistoryFactory({ accountAddress, networkId, networkTokens, superTokens, type });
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
        const whereClause = [];
        const gelatoTasks = [];
        if (type === TRANSACTION.ORIGIN.SUPERFLUID) {
          transactionObj.transactionFee = await transactionUtilService.calculateTransactionFee(networkId, transactionObj.transactionHash);
          for (const transactionOperation of transactionOperations) {
            whereClause.push({
              sender: accountId,
              receiver: transactionOperation.stream_payout.receiver,
              tokenAddress: transactionOperation.stream_payout.tokenAddress,
            });
            transactionOperation.type === TRANSACTION.OPERATIONS.SUPER_TOKEN_STOP_STREAM &&
              gelatoTasks.push({
                networkId,
                sender: accountId,
                accountAddress,
                superTokenAddress: transactionOperation.details.superToken.address,
                tokenAddress: transactionOperation.details.token.address,
              });
          }
          gelatoTasks.length > 0 && (await eventService.publishAppEvent(events.GELATO.DELETE, { tasks: gelatoTasks }));
        }
        await transaction(async () => {
          try {
            if (!txnExists) {
              const transactionCreated = await transactionRepository.create(transactionObj);
              transactionOperations = transactionOperations.map((transactionOperation) => ({
                ...transactionOperation,
                transactionId: transactionCreated.id,
              }));
              if (transactionObj.transactionType === TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT) {
                await streamPayoutRepository.update({ isActive: false }, { [Op.or]: whereClause });
                for (const transactionOperation of transactionOperations) {
                  transactionOperation.stream_payout.sender = accountId;
                }
                await transactionOperationRepository.bulkCreateWithStream(transactionOperations);
              } else {
                await transactionOperationRepository.bulkCreate(transactionOperations);
              }
            }
          } catch (error) {
            logger.error(`Error while capturing transaction hash for ${transactionObj.transactionHash}`, error);
          }
        })();
      }
    };

    const pullTransactionHistoryBySafeAddress = async ({ accountAddress, networkId, type }) => {
      logger.info(`Pulling past transactions from zapper for accountAddress :: ${accountAddress} with networkId :: ${networkId}`);
      await eventService.publishAppEvent(events.PULL_PAST_TRANSACTIONS, { accountAddress, networkId, type });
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
