const { define } = require("../../../containerHelper");

module.exports = define("accountRepository", ({ sequelize }) => {
  let accountModel = sequelize["account"];

  const create = (data) => accountModel.create(data);

  const bulkCreate = (data) => accountModel.bulkCreate(data, { ignoreDuplicates: true });

  const findAllBy = (attributesArr, search) =>
    accountModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    accountModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, accountId) =>
    accountModel.update(data, { where: { id: accountId } });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
  };
});
