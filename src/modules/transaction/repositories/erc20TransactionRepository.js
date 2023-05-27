const { define } = require('src/containerHelper');

module.exports = define('erc20TransactionRepository', ({ sequelize }) => {
  const erc20TransactionModel = sequelize.erc20_transaction;

  const create = async (erc20Transaction) => erc20TransactionModel.create(erc20Transaction);

  const bulkCreate = async (erc20Transactions) => erc20TransactionModel.bulkCreate(erc20Transactions, { ignoreDuplicates: true });

  const update = async (erc20Transaction) => erc20TransactionModel.update(erc20Transaction);

  const bulkUpdate = async (erc20Transactions) => erc20TransactionModel.bulkUpdate(erc20Transactions);

  return {
    create,
    bulkCreate,
    update,
    bulkUpdate,
  };
});
