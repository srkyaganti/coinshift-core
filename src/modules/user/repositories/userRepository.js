const { define } = require('src/containerHelper');

module.exports = define('userRepository', ({ sequelize }) => {
  const userModel = sequelize.user;
  const userOrganisationModel = sequelize.user_organisation;
  const roleMasterModel = sequelize.role_master;
  const userAccountOrganisationModel = sequelize.user_account_organisation;
  const accountModel = sequelize.account;
  const userAdditionalInfoModel = sequelize.user_additional_info;
  const organisationModel = sequelize.organisation;

  const create = (data) =>
    userModel.create(data, {
      include: userAdditionalInfoModel,
    });

  const bulkCreate = (data) =>
    userModel.bulkCreate(data, {
      include: {
        model: userAdditionalInfoModel,
        ignoreDuplicates: true,
      },
      ignoreDuplicates: true,
    });

  const findAllBy = (attributesArr, search) =>
    userModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    userModel.findOne({
      attributes: attributesArr,
      where: search,
      include: {
        model: userAdditionalInfoModel,
        attributes: ['isVerified', 'isAuthenticated'],
      },
    });

  const update = (data, userId) => userModel.update(data, { where: { id: userId } });

  const findUserAccountOrgByWalletAddress = (walletAddress) =>
    userModel.findAll({
      attributes: ['id', 'walletAddress'],
      where: {
        walletAddress,
      },
      include: [
        {
          attributes: ['id', 'userId', 'organisationId'],
          required: false,
          model: userOrganisationModel,
          include: [
            {
              attributes: ['id', 'userOrganisationId', 'accountId'],
              model: userAccountOrganisationModel,
              required: false,
              include: [
                {
                  model: accountModel,
                  attributes: ['accountAddress'],
                },
              ],
            },
          ],
        },
      ],
    });

  const getUserInfoById = (userId) =>
    userModel.findOne({
      subQuery: false,
      where: {
        id: userId,
        isActive: 1,
      },
      attributes: ['walletAddress', 'name', 'email'],
      include: [
        {
          model: userOrganisationModel,
          attributes: ['role_id'],
          required: false,
          where: {
            isActive: 1,
          },
          include: {
            model: roleMasterModel,
            required: false,
            attributes: ['role'],
            where: {
              isActive: 1,
            },
          },
        },
      ],
    });

  const genericFindAllBy = (params) =>
    userModel.findAll({
      attributes: ['id', 'email', 'name', 'walletAddress'],
      where: params,
      include: [
        {
          model: userAdditionalInfoModel,
          attributes: ['title'],
        },
        {
          model: userOrganisationModel,
          attributes: ['id', 'status', 'roleId'],
          include: [{ model: roleMasterModel, attributes: ['role'] }],
        },
      ],
    });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
    findUserAccountOrgByWalletAddress,
    getUserInfoById,
    genericFindAllBy,
  };
});
