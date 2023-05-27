const { define } = require('src/containerHelper');
const chunk = require('lodash/chunk');

module.exports = define(
  'erc20TransactionService',
  ({
    erc20TransactionRepository,
    transactionRepository,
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

    return {
      generateErc20TransactionFromTransaction,
    };
  }
);
