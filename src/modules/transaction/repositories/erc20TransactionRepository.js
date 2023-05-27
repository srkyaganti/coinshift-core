const { define } = require('src/containerHelper');

module.exports = define('erc20TransactionRepository', ({ sequelize }) => {
  const erc20TransactionModel = sequelize.erc20_transaction;

  const create = async (erc20Transaction) => {
    const savedErc20Transaction = await erc20TransactionModel.create(erc20Transaction);
    return savedErc20Transaction;
  };

  const bulkCreate = async (erc20Transactions) => {
    const savedErc20Transactions = await erc20TransactionModel.bulkCreate(erc20Transactions);
    return savedErc20Transactions;
  };

  const update = async (erc20Transaction) => {
    const savedErc20Transaction = await erc20TransactionModel.update(erc20Transaction);
    return savedErc20Transaction;
  };

  const bulkUpdate = async (erc20Transactions) => {
    const savedErc20Transactions = await erc20TransactionModel.bulkUpdate(erc20Transactions);
    return savedErc20Transactions;
  };

  return {
    create,
    bulkCreate,
    update,
    bulkUpdate,
  };
});
