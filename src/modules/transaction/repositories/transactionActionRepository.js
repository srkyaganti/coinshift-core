const { define } = require('src/containerHelper');

module.exports = define('transactionActionRepository', ({ sequelize }) => {
  const transactionActionModel = sequelize.transaction_action;

  const bulkCreate = async (data) => transactionActionModel.bulkCreate(data, { ignoreDuplicated: true });

  const update = (id, status) => transactionActionModel.update({ status }, { where: { id } });

  const findBy = async (attributesArr, search) =>
    transactionActionModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  return { bulkCreate, findBy, update };
});
