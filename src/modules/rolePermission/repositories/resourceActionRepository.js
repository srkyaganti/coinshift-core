const { define } = require('src/containerHelper');

module.exports = define('resourceActionRepository', ({ sequelize }) => {
  const resourceActionModel = sequelize.resource_action;

  const create = (data) => resourceActionModel.create(data);

  const findOrCreate = (whereClause, data) => resourceActionModel.findOrCreate({ where: whereClause, defaults: data });

  const findAllBy = (attributesArr, search) =>
    resourceActionModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    resourceActionModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, userId) => resourceActionModel.update(data, { where: { id: userId } });

  return {
    findOrCreate,
    create,
    findAllBy,
    update,
    findBy,
  };
});
