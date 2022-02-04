const { define } = require('src/containerHelper');

module.exports = define('roleResourceRepository', ({ sequelize }) => {
  const roleResourceModel = sequelize.role_resource;

  const create = (data) => roleResourceModel.create(data);

  const bulkCreate = (data) => roleResourceModel.bulkCreate(data, { ignoreDuplicates: true });

  const findAllBy = (attributesArr, search) =>
    roleResourceModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    roleResourceModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, userId) => roleResourceModel.update(data, { where: { id: userId } });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
  };
});
