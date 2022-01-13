const { define } = require('src/containerHelper');

module.exports = define('snapShotRepository', ({ sequelize }) => {
  const snapShotRepositoryModel = sequelize.snapshots;

  const create = (data) => snapShotRepositoryModel.create(data);

  const findAllBy = (attributesArr, search) =>
    snapShotRepositoryModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    snapShotRepositoryModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, id) =>
    snapShotRepositoryModel.update(data, { where: { id } });

  return {
    create,
    findAllBy,
    update,
    findBy,
  };
});
