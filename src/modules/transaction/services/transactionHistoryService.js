const { define } = require('src/containerHelper');

module.exports = define(
  'transactionHistoryService',
  ({ accountService, transactionRepository, userAccountOrganisationService, logger, zapperApiIntegrationService, transactionUtilService }) => {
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
      const hashList = transactionHistory.map((transaction) => transaction.transactionHash);
      const transactionHashes = await transactionUtilService.getAllTransactionHash(hashList);
      for (const transaction of transactionHistory) {
        for (const organisation of organisations) {
          if (transactionHashes.includes(transaction.transactionHash)) {
            logger.info(`Transaction Hash already captured :: ${transaction.transactionHash}`);
            continue;
          }
          transaction.accountId = accountId;
          transaction.organisationId = organisation.id;
          await transactionRepository.createWithOperations(transaction);
          console.log(JSON.stringify(transaction));
        }
      }
    };

    return { pullTransactionHistoryBySafeAddress };
  }
);
