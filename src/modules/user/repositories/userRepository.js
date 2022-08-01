const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define('userRepository', ({ sequelize }) => {
  const userModel = sequelize.user;
  const userOrganisationModel = sequelize.user_organisation;
  const roleMasterModel = sequelize.role_master;
  const userAccountOrganisationModel = sequelize.user_account_organisation;
  const accountModel = sequelize.account;
  const userAdditionalInfoModel = sequelize.user_additional_info;

  const create = (data) => userModel.create(data, { include: userAdditionalInfoModel });

  const bulkCreate = (data) =>
    userModel.bulkCreate(data, {
      include: { model: userAdditionalInfoModel, ignoreDuplicates: true },
      ignoreDuplicates: true,
    });

  const findAllBy = (attributesArr, search) => userModel.findAll({ attributes: attributesArr, where: search });

  const findUserAndOrgInfo = (walletAddresses, organisationId) =>
    userModel.findAll({
      where: { walletAddress: walletAddresses },
      attributes: ['id', 'walletAddress', 'name', 'email'],
      include: [
        {
          attributes: ['id', 'status'],
          where: { isActive: true, organisationId },
          model: userOrganisationModel,
          required: true,
        },
      ],
    });

  const findBy = (attributesArr, search) =>
    userModel.findOne({
      attributes: attributesArr,
      where: search,
      include: { model: userAdditionalInfoModel, attributes: ['isVerified', 'isAuthenticated', 'title'] },
    });

  const update = (data, userId) => userModel.update(data, { where: { id: userId } });

  const findUserAccountOrgByWalletAddress = (walletAddress, organisationId) =>
    userModel.findAll({
      attributes: ['id', 'walletAddress'],
      where: { walletAddress },
      include: [
        {
          attributes: ['id', 'userId', 'organisationId'],
          required: false,
          where: { isActive: true, organisationId },
          model: userOrganisationModel,
          include: [
            {
              attributes: ['id', 'userOrganisationId', 'accountId'],
              model: userAccountOrganisationModel,
              required: false,
              where: { isActive: true },
              include: [{ model: accountModel, required: false, attributes: ['accountAddress'] }],
            },
          ],
        },
      ],
    });

  const getUserInfoById = (userId) =>
    userModel.findOne({
      subQuery: false,
      where: { id: userId, isActive: 1 },
      attributes: ['walletAddress', 'name', 'email'],
      include: [
        {
          model: userOrganisationModel,
          attributes: ['role_id'],
          required: false,
          where: { isActive: 1 },
          include: { model: roleMasterModel, required: false, attributes: ['role'], where: { isActive: 1 } },
        },
      ],
    });

  const genericFindAllBy = (params) =>
    userModel.findAll({
      attributes: ['id', 'email', 'name', 'walletAddress'],
      where: params,
      order: [['created_at', 'DESC']],
      include: [
        { model: userAdditionalInfoModel, attributes: ['title'] },
        {
          model: userOrganisationModel,
          attributes: ['id', 'status', 'roleId'],
          where: { isActive: true },
          include: [
            { model: roleMasterModel, attributes: ['role'] },
            {
              model: userAccountOrganisationModel,
              attributes: ['accountId', 'id'],
              required: false,
              where: { isActive: true },
              include: {
                model: accountModel,
                attributes: ['accountAddress'],
                where: {
                  accountAddress: { [Op.ne]: null },
                },
              },
            },
          ],
        },
      ],
    });

  const findCount = () =>
    userModel.count({
      where: { isActive: true },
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
    findUserAndOrgInfo,
    findCount,
  };
});
