const { define } = require('src/containerHelper');

module.exports = define('transactionUserActionRepository', ({ sequelize }) => {
  const transactionUserActionsModel = sequelize.transaction_user_action;

  const create = async (action) => transactionUserActionsModel.create(action);

  const findAllBy = async (attributesArr, search) =>
    transactionUserActionsModel.findAll({
      attributes: attributesArr,
      where: search,
      order: [['created_at', 'ASC']],
    });

  const findBy = async (attributesArr, search) =>
    transactionUserActionsModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = async (data, userId, transactionId) => transactionUserActionsModel.update(data, { where: { userId, transactionId } });

  return {
    create,
    findAllBy,
    update,
    findBy,
  };
});
