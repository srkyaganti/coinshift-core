const { define } = require('src/containerHelper');

module.exports = define('transactionActionRepository', ({ sequelize }) => {
  const transactionActionModel = sequelize.transaction_action;

  const bulkCreate = async (data) => transactionActionModel.bulkCreate(data, { ignoreDuplicated: true });

  const update = (status, entityId) => transactionActionModel.update({ status }, { where: { entityId } });

  const findBy = async (attributesArr, search) =>
    transactionActionModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const findAllBy = async (attributesArr, search) =>
    transactionActionModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  return { bulkCreate, findBy, update, findAllBy };
});
