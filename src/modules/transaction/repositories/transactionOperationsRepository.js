const { define } = require('src/containerHelper');

module.exports = define('transactionOperationRepository', ({ sequelize }) => {
  const operationsModel = sequelize.transaction_operation;

  const create = async (data) => operationsModel.create(data);

  const bulkCreate = async (data) => {
    const transactions = Array.isArray(data) ? data : [data];
    await operationsModel.bulkCreate(transactions, { ignoreDuplicates: true });
  };

  const findAllBy = async (attributesArr, search) =>
    operationsModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findAllByWithoutPagination = async (attributesArr, search) =>
    operationsModel.findAll({
      attributes: attributesArr,
      where: search,
      include: [
        {
          model: sequelize.transaction,
          attributes: ['id'],
        },
      ],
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
    bulkCreate,
    findAllBy,
    update,
    bulkUpdate,
    findBy,
    findAllByWithoutPagination,
  };
});
