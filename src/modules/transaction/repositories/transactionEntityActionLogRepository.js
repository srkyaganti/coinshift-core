const { define } = require('src/containerHelper');

module.exports = define('transactionEntityActionLogRepository', ({ sequelize }) => {
  const transactionEntityActionLogModel = sequelize.transaction_entity_action_log;

  const bulkCreate = async (data) => transactionEntityActionLogModel.bulkCreate(data, { ignoreDuplicated: true });

  const update = (status, entityId) => transactionEntityActionLogModel.update({ status }, { where: { entityId } });

  const findBy = async (attributesArr, search) => transactionEntityActionLogModel.findOne({ attributes: attributesArr, where: search });

  const findAllBy = async (attributesArr, search) => transactionEntityActionLogModel.findAll({ attributes: attributesArr, where: search });

  return { bulkCreate, findBy, update, findAllBy };
});
