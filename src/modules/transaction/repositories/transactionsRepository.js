const { define } = require('src/containerHelper');

module.exports = define('transactionRepository', ({ sequelize }) => {
  const transactionModel = sequelize.transaction;
  const transactionUserActionModel = sequelize.transaction_user_action;
  const transactionOperationModel = sequelize.transaction_operation;
  const userModel = sequelize.user;

  const create = async (data) => transactionModel.create(data);

  const findAllBy = async (attributesArr, search) => transactionModel.findAll({ attributes: attributesArr, where: search });

  const findBy = async (attributesArr, search) => transactionModel.findOne({ attributes: attributesArr, where: search });

  const update = async (data, id) => transactionModel.update(data, { where: { id } });

  const findTransactionInfoByTransactionId = (transactionId) =>
    transactionModel.findOne({
      attributes: ['origin', 'direction', 'executionStatus', 'web3Data'],
      where: { id: transactionId },
      include: [
        {
          model: transactionUserActionModel,
          attributes: ['signature', 'action'],
          include: { model: userModel, attributes: ['walletAddress', 'name', 'email'] },
        },
        { model: transactionOperationModel, attributes: ['type'] },
      ],
    });

  const findTransactionsByAccountId = (accountId) =>
    transactionModel.findAll({
      attributes: ['origin', 'direction', 'executionStatus', 'web3Data', 'created_at'],
      order: [['created_at', 'DESC']],
      where: { accountId },
      include: [
        {
          model: transactionUserActionModel,
          attributes: ['signature', 'action'],
          include: { model: userModel, attributes: ['walletAddress', 'name', 'email'] },
        },
        { model: transactionOperationModel, attributes: ['type'] },
      ],
    });

  return { create, findAllBy, update, findBy, findTransactionInfoByTransactionId, findTransactionsByAccountId };
});
