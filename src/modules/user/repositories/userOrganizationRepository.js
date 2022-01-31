const { define } = require('src/containerHelper');

module.exports = define('userOrganizationRepository', ({ sequelize }) => {
  const userOrganizationModel = sequelize.user_organization;
  const organizationModel = sequelize.organization;

  const create = (data) => userOrganizationModel.create(data);

  const bulkCreate = (data) =>
    userOrganizationModel.bulkCreate(data, { ignoreDuplicates: true });

  const findAllBy = (attributesArr, search) =>
    userOrganizationModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    userOrganizationModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, organizationId, userId) =>
    userOrganizationModel.update(data, { where: { userId, organizationId } });

  const findOrgByUserId = (userId) =>
    userOrganizationModel.findAll({
      attributes: ['id', 'userId', 'organizationId', 'role', 'status'],
      where: {
        userId,
        isActive: 1,
      },
      include: [
        {
          model: organizationModel,
          attributes: ['name', 'logo', 'type'],
          where: {
            isActive: 1,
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
    findOrgByUserId,
  };
});
