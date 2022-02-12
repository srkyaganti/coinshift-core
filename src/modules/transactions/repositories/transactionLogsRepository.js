const { define } = require('src/containerHelper');

module.exports = define('transactionLogsRepository', ({ sequelize }) => {
  const transactionLogsModel = sequelize.transaction_logs;

  const create = async (data) => {
    const logs = Array.isArray(data) ? data : [data];
    return transactionLogsModel.bulkCreate(logs, { validate: true, returning: true });
  };

  const findAllBy = async (attributesArr, search) =>
    transactionLogsModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = async (attributesArr, search) =>
    transactionLogsModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  return {
    create,
    findAllBy,
    findBy,
  };
});
