const { define } = require('src/containerHelper');

module.exports = define('accountRepository', ({ sequelize }) => {
  const accountModel = sequelize.account;

  const create = (data) => accountModel.create(data);

  const bulkCreate = (data) => accountModel.bulkCreate(data, { ignoreDuplicates: true });

  const bulkUpdate = (data) => accountModel.bulkCreate(data, { updateOnDuplicate: ['isActive'] });

  const findAllBy = (attributesArr, search) =>
    accountModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findAllByWithLimit = (attributesArr, search, offset, limit) =>
    accountModel.findAll({
      attributes: attributesArr,
      where: search,
      limit,
      offset,
    });

  const findBy = (attributesArr, search) =>
    accountModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, accountId) => accountModel.update(data, { where: { id: accountId } });

  const updateBy = (data, fieldObj) => accountModel.update(data, { where: fieldObj });

  const findCount = () =>
    accountModel.count({
      where: { isActive: true },
    });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
    updateBy,
    findAllByWithLimit,
    bulkUpdate,
    findCount,
  };
});
