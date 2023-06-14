const { define } = require('src/containerHelper');

module.exports = define(
  'erc20CashflowService',
  ({ organisationAccountRepository, transactionRepository, organisationRepository, constants: { TRANSACTION } }) => {
    const mapToResponse = ({ enrichedTransactions, organisationDetails }) =>
      enrichedTransactions
        .map((transaction) => {
          const modifiedTransactionOperations = [];
          const {
            account: { accountAddress: sourceAccountAddress, networkId },
            transactionHash,
            id: transactionId,
            executionPlatform,
            executionStatus,
            origin,
            transaction_operations: transactionOperations,
            entity_tags: entityTags,
          } = transaction;

          for (const txOperation of transactionOperations) {
            const { id: transactionOperationId, type, details } = txOperation;

            const transactionObject = {
              orgName: organisationDetails.name,
              networkId,
              txnLabels: entityTags.map((tag) => ({ id: tag.tagId, name: tag.tag.name })),
              txnNotes: '',
              accountAddress: sourceAccountAddress,
              receiverAddress: TRANSACTION.OPERATIONS.ERC20_OUTGOING ? details.to : sourceAccountAddress,
              direction: type,

              transactionId,
              transactionOperationId,
              transactionHash,

              operationType: type,
              sourceAccountAddress,
              executionPlatform,
              executionStatus,
              origin,
              from: type === TRANSACTION.OPERATIONS.ERC20_OUTGOING ? sourceAccountAddress : details.to,
              to: type === TRANSACTION.OPERATIONS.ERC20_OUTGOING ? details.to : sourceAccountAddress,
              tokenAmount: details.amount,
              fiatAmount: details.fiatBalance, // todo: verify data
              fiatConversion: details.fiatConversion,
              tokenAddress: details?.token?.address,
              tokenSymbol: details?.token?.symbol,
              tokenLogoUrl: details?.token?.logoUrl,
              timestamp: transaction.executedAt,
              createdAt: transaction.createdAt,
              updatedAt: transaction.updatedAt,
            };

            modifiedTransactionOperations.push(transactionObject);
          }

          return modifiedTransactionOperations;
        })
        .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    const getAllTransactionsByOrganisationIdAndAccounts = async ({ organisationId, accounts, startDate, endDate }) => {
      const organisationDetails = await organisationRepository.findBy(['id', 'name', 'slug'], { id: organisationId });
      const accountAddressByOrganisationId = (
        await organisationAccountRepository.findAllByWithAccountDetails(['accountId'], {
          organisationId,
          isActive: true,
        })
      ).map((e) => e.get({ plain: true }));

      let finalAccounts = accountAddressByOrganisationId;

      if (accounts) {
        finalAccounts = accountAddressByOrganisationId.filter((e) =>
          accounts.map((accAddress) => accAddress.toLowerCase()).includes(`${e.account.networkId}_${e.account.accountAddress.toLowerCase()}`)
        );
      }
      const accountIds = finalAccounts.map((e) => e.accountId);

      const result = [];
      for (const accountId of accountIds) {
        const enrichedTransactions = await transactionRepository.getEnrichedERC20TransactionsByAccountIdDateRange(
          organisationId,
          accountId,
          startDate,
          endDate
        );
        result.push(mapToResponse({ enrichedTransactions, organisationDetails }));
      }

      return result.flat(2);
    };

    return { getAllTransactionsByOrganisationIdAndAccounts };
  }
);
