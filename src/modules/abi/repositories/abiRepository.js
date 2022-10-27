const { define } = require('src/containerHelper');

module.exports = define('abiRepository', ({ sequelize }) => {
  const abiModel = sequelize.abi;

  const create = (data) => abiModel.create(data);

  const bulkCreate = (data) => abiModel.bulkCreate(data, { ignoreDuplicates: true });

  const findAllBy = (attributesArr, search) =>
    abiModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    abiModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, abiId) => abiModel.update(data, { where: { id: abiId } });

  const updateBy = (data, fieldObj) => abiModel.update(data, { where: fieldObj });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
    updateBy,
  };
});
