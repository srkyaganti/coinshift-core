const { define } = require('src/containerHelper');

module.exports = define('networkContractAbiRepository', ({ sequelize }) => {
  const networkContractAbiModel = sequelize.network_contract_abi;

  const create = (data) => networkContractAbiModel.create(data);

  const bulkCreate = (data) => networkContractAbiModel.bulkCreate(data, { ignoreDuplicates: true });

  const findAllBy = (attributesArr, search) =>
    networkContractAbiModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    networkContractAbiModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, id) => networkContractAbiModel.update(data, { where: { id } });

  const updateBy = (data, fieldObj) => networkContractAbiModel.update(data, { where: fieldObj });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
    updateBy,
  };
});
