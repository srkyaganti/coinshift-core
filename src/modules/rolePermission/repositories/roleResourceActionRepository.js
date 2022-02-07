const { define } = require('src/containerHelper');

module.exports = define('roleResourceActionRepository', ({ sequelize }) => {
  const { resource, role_resource: roleResourceModel, role_master: roleMasterModel, resource_action: resourceActionModel } = sequelize;

  const create = (data) => roleResourceModel.create(data);

  const bulkCreate = (data) => roleResourceModel.bulkCreate(data);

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

  const findAllResourceByRoleId = (roleId) =>
    roleResourceModel.findAll({
      where: { roleId },
      include: [
        {
          model: roleMasterModel,
        },
        {
          model: resourceActionModel,
          include: {
            model: resource,
          },
        },
      ],
    });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
    findAllResourceByRoleId,
  };
});
