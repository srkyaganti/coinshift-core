const { define } = require('src/containerHelper');

module.exports = define('userOrganizationRepository', ({ sequelize }) => {
  let userOrganizationModel = sequelize['user_organization'];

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

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
  };
});
