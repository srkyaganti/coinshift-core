const { omit } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define(
  'transactionHistoryService',
  ({
    accountService,
    transactionDecorator: { transaction },
    transactionRepository,
    userAccountOrganisationService,
    transactionOperationRepository,
    logger,
    zapperApiIntegrationService,
    transactionUtilService,
  }) => {
    const pullTransactionHistoryBySafeAddress = async (safeAddress) => {
      const account = await accountService.findAccountByAccountAddress(safeAddress);
      if (!account) {
        logger.error('Account not found');
        return;
      }
      const { networkId, id: accountId } = account.get({ plain: true });
      const organisations = await userAccountOrganisationService.findAllOrganisationsByAccountId(accountId);
      if (!organisations) {
        logger.error('Organisation not found');
        return;
      }
      const { transactionTransformerList: transactionHistory } = await zapperApiIntegrationService.getTransactionHistory(safeAddress, networkId);
      const hashList = transactionHistory.map((transactionItem) => transactionItem.transactionHash);
      const transactionHashes = await transactionUtilService.getAllTransactionHash(hashList);
      for (const transactionItem of transactionHistory) {
        for (const organisation of organisations) {
          if (transactionHashes.includes(transactionItem.transactionHash)) {
            logger.info(`Transaction Hash already captured :: ${transactionItem.transactionHash}`);
            continue;
          }
          transactionItem.accountId = accountId;
          transactionItem.organisationId = organisation.id;
          let { transactionOperations } = transactionItem;
          const transactionObj = omit(['transactionOperations'], transactionItem);
          console.log(transactionObj);
          await transaction(async () => {
            try {
              const transactionCreated = await transactionRepository.create(transactionObj);
              transactionOperations = transactionOperations.map((transactionOperation) => ({
                ...transactionOperation,
                transactionId: transactionCreated.id,
              }));
              await transactionOperationRepository.bulkCreate(transactionOperations);
            } catch (error) {
              console.log(error);
            }
          })();
        }
      }
    };

    return { pullTransactionHistoryBySafeAddress };
  }
);
