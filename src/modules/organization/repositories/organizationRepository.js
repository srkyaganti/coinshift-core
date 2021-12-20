const { define } = require("../../../containerHelper");

module.exports = define("organizationRepository", ({ sequelize }) => {
  let organizationModel = sequelize["organization"];

  const create = (data) => organizationModel.create(data);

  const bulkCreate = (data) => organizationModel.bulkCreate(data,{ ignoreDuplicates: true });

  const findAllBy = (attributesArr, search) =>
    organizationModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    organizationModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, organizationId) =>
    organizationModel.update(data, { where: { id: organizationId } });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
  };
});
