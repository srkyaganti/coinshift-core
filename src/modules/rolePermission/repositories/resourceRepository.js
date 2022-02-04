const { define } = require('src/containerHelper');

module.exports = define('resourceRepository', ({ sequelize }) => {
  const resourceModel = sequelize.resource;
  const resourceActionModel = sequelize.resource_action;

  const create = (data) => resourceModel.create(data);

  const findOrCreate = (whereClause) => resourceModel.findOrCreate({ where: whereClause, defaults: whereClause });

  const findAllBy = (attributesArr, search) =>
    resourceModel.findAll({
      attributes: attributesArr,
      where: search,
      include: [
        {
          model: resourceActionModel,
        },
      ],
    });

  const findBy = (attributesArr, search) => resourceModel.findOne({ attributes: attributesArr, where: search });

  const update = (data, userId) => resourceModel.update(data, { where: { id: userId } });

  return {
    create,
    findAllBy,
    update,
    findBy,
    findOrCreate,
  };
});
