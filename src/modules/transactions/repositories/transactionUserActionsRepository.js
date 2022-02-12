const { define } = require('src/containerHelper');

module.exports = define('transactionUserActionsRepository', ({ sequelize }) => {
  const transactionUserActionsModel = sequelize.transaction_user_actions;

  const create = async (action) => transactionUserActionsModel.create(action);

  const findAllBy = async (attributesArr, search) =>
    transactionUserActionsModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = async (attributesArr, search) =>
    transactionUserActionsModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = async (data, id) => transactionUserActionsModel.update(data, { where: { id } });

  return {
    create,
    findAllBy,
    update,
    findBy,
  };
});
