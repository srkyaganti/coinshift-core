const { define } = require('src/containerHelper');

module.exports = define(
  'erc20TransactionService',
  ({ erc20TransactionRepository, transactionRepository, transactionOperationRepository, logger }) => {
    const generateErc20TransactionFromTransaction = ({ eventName, data: { modelName, hook, id, where } }) => {};

    return {
      generateErc20TransactionFromTransaction,
    };
  }
);
