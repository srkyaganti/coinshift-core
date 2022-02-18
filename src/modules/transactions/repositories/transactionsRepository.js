const { define } = require('src/containerHelper');

module.exports = define('transactionsRepository', ({ sequelize }) => {
  const transactionsModel = sequelize.transactions;

  const create = async (data) => {
    const transactions = Array.isArray(data) ? data : [data];
    return transactionsModel.bulkCreate(transactions, { validate: true, returning: true });
  };

  const findAllBy = async (attributesArr, search) =>
    transactionsModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = async (attributesArr, search) =>
    transactionsModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const bulkUpdate = async (data) => {
    const transactions = Array.isArray(data) ? data : [data];
    transactionsModel.bulkCreate(transactions, { updateOnDuplicate: ['id'] });
  };

  const update = async (data, id) => transactionsModel.update(data, { where: { id } });

  return {
    create,
    findAllBy,
    update,
    bulkUpdate,
    findBy,
  };
});
