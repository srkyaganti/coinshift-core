const { define } = require('src/containerHelper');

module.exports = define('accountRepository', ({ sequelize }) => {
  const accountModel = sequelize.account;

  const create = (data) => accountModel.create(data);

  const bulkCreate = (data) => accountModel.bulkCreate(data, { ignoreDuplicates: true });

  const findAllBy = (attributesArr, search) =>
    accountModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findAllByWithLimit = (attributesArr, search, limit) =>
    accountModel.findAll({
      attributes: attributesArr,
      where: search,
      limit,
    });

  const findBy = (attributesArr, search) =>
    accountModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, accountId) => accountModel.update(data, { where: { id: accountId } });

  const updateBy = (data, fieldObj) => accountModel.update(data, { where: fieldObj });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
    updateBy,
    findAllByWithLimit,
  };
});
