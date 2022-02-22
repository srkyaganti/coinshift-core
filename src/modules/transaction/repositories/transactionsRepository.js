const { define } = require('src/containerHelper');

module.exports = define('transactionRepository', ({ sequelize }) => {
  const transactionModel = sequelize.transaction;
  const transactionUserActionModel = sequelize.transaction_user_action;
  const transactionOperationModel = sequelize.transaction_operation;

  const create = async (data) => transactionModel.create(data);

  const findAllBy = async (attributesArr, search) =>
    transactionModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = async (attributesArr, search) =>
    transactionModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const bulkUpdate = async (data) => {
    const transactions = Array.isArray(data) ? data : [data];
    transactionModel.bulkCreate(transactions, { updateOnDuplicate: ['id'] });
  };

  const update = async (data, id) => transactionModel.update(data, { where: { id } });

  const findTransactionInfoByTransactionId = (transactionId) =>
    transactionModel.findOne({
      attributes: ['origin', 'direction', 'executionStatus'],
      where: { id: transactionId },
      include: [
        { model: transactionUserActionModel, attributes: ['signature', 'action'] },
        { model: transactionOperationModel, attributes: ['type'] },
      ],
    });

  return { create, findAllBy, update, bulkUpdate, findBy, findTransactionInfoByTransactionId };
});
