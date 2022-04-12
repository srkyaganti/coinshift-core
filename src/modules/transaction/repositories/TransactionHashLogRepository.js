const { define } = require('src/containerHelper');

module.exports = define('transactionHashLogRepository', ({ sequelize }) => {
  const transactionLogsModel = sequelize.transaction_hash_log;

  const create = async (data) => transactionLogsModel.create(data);

  const update = async (data, transactionId, transactionHash) => transactionLogsModel.update(data, { where: { transactionId, transactionHash } });

  const findAllBy = async (attributesArr, search) => transactionLogsModel.findAll({ attributes: attributesArr, where: search });

  const findBy = async (attributesArr, search) => transactionLogsModel.findOne({ attributes: attributesArr, where: search });

  return {
    create,
    findAllBy,
    findBy,
    update,
  };
});
