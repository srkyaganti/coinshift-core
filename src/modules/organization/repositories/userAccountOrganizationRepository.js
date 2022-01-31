const { define } = require('src/containerHelper');

module.exports = define(
  'userAccountOrganizationRepository',
  ({ sequelize, constants: { USER_ROLES } }) => {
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

    const findUserAccountOrgByUserIdOrgId = (userOrgId) =>
      userAccountOrganizationModel.findAll({
        attributes: ['id', 'accountId'],
        subQuery: false,
        where: {
          userOrganizationId: userOrgId,
          isActive: 1,
        },
        include: [
          {
            attributes: [
              'accountAddress',
              'networkId',
              'threshold',
              'isImported',
            ],
            where: { isActive: 1 },
            required: false,
            model: accountModel,
          },
          {
            attributes: ['id', 'organizationId', 'role'],
            where: { isActive: 1, role: USER_ROLES.SIGNER },
            model: userOrganizationModel,
            required: false,
            include: [
              {
                where: { isActive: 1 },
                model: userModel,
                attributes: ['walletAddress', 'name', 'email'],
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
