const { define } = require("../../../containerHelper");

module.exports = define("labelsRepository", ({ sequelize }) => {
  let labelsModel = sequelize["labels"];

  const create = (data) =>
    labelsModel.bulkCreate(data);

  const findAllBy = (attributes, search, limit, offset) =>
    labelsModel.findAll({
      attributes: attributes,
      where: search,
      limit,
      offset
    });

  const findBy = (attributes, search) =>
    labelsModel.findOne({
      attributes: attributes,
      where: search,
    });

  const update = (data) =>
    labelsModel.bulkCreate(data, { updateOnDuplicate: ['id'] });

  return {
    create,
    findAllBy,
    update,
    findBy,
  };
});
