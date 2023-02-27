const { define } = require('src/containerHelper');

module.exports = define('transactionUserActionRepository', ({ sequelize }) => {
  const transactionUserActionsModel = sequelize.transaction_user_action;

  const create = async (action) => transactionUserActionsModel.create(action);

  const bulkCreate = async (action) => transactionUserActionsModel.bulkCreate(action, { ignoreDuplicates: true });

  const bulkUpdate = async (action) => transactionUserActionsModel.bulkCreate(action, { updateOnDuplicate: ['updatedAt', 'signature'] });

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

  const destroy = async ({ where }) => transactionUserActionsModel.destroy({ where });

  return {
    create,
    findAllBy,
    update,
    findBy,
    bulkCreate,
    bulkUpdate,
    destroy,
  };
});
