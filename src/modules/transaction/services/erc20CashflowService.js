const { define } = require('src/containerHelper');
const chunk = require('lodash/chunk');
const { Op } = require('sequelize');

module.exports = define(
  'erc20TransactionService',
  ({
    organisationAccountRepository,
    erc20TransactionRepository,
    transactionRepository,
    organisationRepository,
    constants: { TRANSACTION },
    transactionDecorator: { transaction: dbTransaction },
    web3,
    config,
  }) => {
    const generateErc20TransactionFromTransaction = async ({ data: { id, where } }) => {
      let filters = {};
      if (id) {
        filters.id = id;
      }
      if (where) {
        filters = { ...filters, ...where };
      }
      const transactions = transactionRepository.findSuccessfulTransactionErc20OperationsForFilters(filters);

      for (const transaction of transactions) {
        const {
          account: { accountAddress: sourceAccountAddress, networkId },
          transactionHash,
          id: transactionId,
          transaction_operations: transactionOperations,
        } = transaction;

        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        const transactionReceipt = await web3RpcInstance.getTransactionReceipt(transactionHash);
        const transactionBlock = await web3RpcInstance.eth.getBlock(transactionReceipt.blockNumber);
        // NOTE: This will not be required, we can use the executedAt field from the transaction table once we have the data from indexer
        const timestamp = new Date(transactionBlock.timestamp * 1000);

        const erc20Transactions = [];

        transactionOperations.forEach((txnOperation) => {
          const { id: transactionOperationId, type, details } = txnOperation;
          erc20Transactions.push({
            transactionId,
            transactionOperationId,
            networkId,
            type,
            sourceAccountAddress,
            from: type === TRANSACTION.OPERATIONS.ERC20_OUTGOING ? sourceAccountAddress : details.to,
            to: type === TRANSACTION.OPERATIONS.ERC20_OUTGOING ? details.to : sourceAccountAddress,
            amount: details.amount,
            fiatBalance: details.fiatBalance,
            fiatConversion: details.fiatConversion,
            tokenAddress: details.token.address,
            tokenSymbol: details.token.symbol,
            tokenLogoUrl: details.token.logoUrl,
            timestamp,
          });
        });

        const chunkSize = 100;
        chunk(erc20Transactions, chunkSize);
        await dbTransaction(async () => {
          chunk(erc20Transactions, chunkSize);
          await erc20TransactionRepository.bulkCreate(erc20Transactions);
        });
      }
    };

    const mapToResponse = ({ enrichedTransactions, organisationDetails }) =>
      enrichedTransactions.map((transaction) => {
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
            tokenAddress: details.token.address,
            tokenSymbol: details.token.symbol,
            tokenLogoUrl: details.token.logoUrl,
            timestamp: transaction.executedAt,
            createdAt: transaction.createdAt,
            updatedAt: transaction.updatedAt,
          };

          modifiedTransactionOperations.push(transactionObject);
        }

        return modifiedTransactionOperations;
      });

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
        const enrichedTransactions = await transactionRepository.getEnrichedERC20TransactionsByAccountIdDateRange(accountId, startDate, endDate);
        result.push(mapToResponse({ enrichedTransactions, organisationDetails }));
      }

      return result.flat(2);
    };

    return {
      generateErc20TransactionFromTransaction,
      getAllTransactionsByOrganisationIdAndAccounts,
    };
  }
);
