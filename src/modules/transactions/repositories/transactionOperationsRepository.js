const { define } = require('src/containerHelper');

module.exports = define('transactionOperationsRepository', ({ sequelize }) => {
  const operationsModel = sequelize.transaction_operations;

  const create = async (data) => {
    const operations = Array.isArray(data) ? data : [data];
    return operationsModel.bulkCreate(operations, { validate: true, returning: true });
  };

  const findAllBy = async (attributesArr, search) =>
    operationsModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = async (attributesArr, search) =>
    operationsModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const bulkUpdate = async (data) => {
    const transactions = Array.isArray(data) ? data : [data];
    operationsModel.bulkCreate(transactions, { updateOnDuplicate: ['id'] });
  };

  const update = async (data, id) => operationsModel.update(data, { where: { id } });

  return {
    create,
    findAllBy,
    update,
    bulkUpdate,
    findBy,
  };
});
