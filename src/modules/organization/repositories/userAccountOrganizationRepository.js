const { define } = require('src/containerHelper');

module.exports = define(
  'userAccountOrganizationRepository',
  ({ sequelize }) => {
    let userAccountOrganizationModel = sequelize['user_account_organization'];

    const create = (data) => userAccountOrganizationModel.create(data);

    const bulkCreate = (data) =>
      userAccountOrganizationModel.bulkCreate(data, { ignoreDuplicates: true });

    const findAllBy = (attributesArr, search) =>
      userAccountOrganizationModel.findAll({
        attributes: attributesArr,
        where: search,
      });

    const findBy = (attributesArr, search) =>
      userAccountOrganizationModel.findOne({
        attributes: attributesArr,
        where: search,
      });

    const update = (data, userId, accountId, organizationId) =>
      userAccountOrganizationModel.update(data, {
        where: { userId, accountId, organizationId },
      });

    return {
      create,
      bulkCreate,
      findAllBy,
      update,
      findBy,
    };
  }
);
