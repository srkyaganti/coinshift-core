const { define } = require('src/containerHelper');

module.exports = define('roleResourcePermissionRepository', ({ sequelize }) => {
  const roleResourcePermissionModel = sequelize.role_resource_permission;

  const create = (data) => roleResourcePermissionModel.create(data);

  const findAllBy = (attributesArr, search) =>
    roleResourcePermissionModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    roleResourcePermissionModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, userId) => roleResourcePermissionModel.update(data, { where: { id: userId } });

  return {
    create,
    findAllBy,
    update,
    findBy,
  };
});
