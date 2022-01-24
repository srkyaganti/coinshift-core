const { define } = require('src/containerHelper');

module.exports = define(
  'userAccountOrganizationRepository',
  ({ sequelize }) => {
    const userAccountOrganizationModel = sequelize.user_account_organization;
    const userModel = sequelize.user;
    const userOrganizationModel = sequelize.user_organization;
    const accountModel = sequelize.account;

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

    const findUserAccountOrgByUserIdOrgId = (userId, orgId) =>
      userOrganizationModel.findAll({
        attributes: ['id', 'userId', 'organizationId'],
        subQuery: false,
        where: {
          userId,
          organizationId: orgId,
          isActive: 1,
        },
        include: [
          {
            attributes: ['walletAddress', 'name', 'email'],
            where: { isActive: 1 },
            required: false,
            model: userModel,
          },
          {
            attributes: ['id', 'userOrganizationId', 'accountId'],
            where: { isActive: 1 },
            model: userAccountOrganizationModel,
            required: false,
            include: [
              {
                where: { isActive: 1 },
                model: accountModel,
                attributes: ['accountAddress', 'threshold'],
              },
            ],
          },
        ],
      });

    return {
      create,
      bulkCreate,
      findAllBy,
      findUserAccountOrgByUserIdOrgId,
      update,
      findBy,
    };
  }
);
