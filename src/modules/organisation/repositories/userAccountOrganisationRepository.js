const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define('userAccountOrganisationRepository', ({ sequelize }) => {
  const userAccountOrganisationModel = sequelize.user_account_organisation;
  const userModel = sequelize.user;
  const userOrganisationModel = sequelize.user_organisation;
  const accountModel = sequelize.account;
  const roleMasterModel = sequelize.role_master;
  const organisationModel = sequelize.organisation;

  const create = (data) => userAccountOrganisationModel.create(data);

  const bulkCreate = (data) => userAccountOrganisationModel.bulkCreate(data, { ignoreDuplicates: true });

  const bulkUpdate = (data, attributesArr) => userAccountOrganisationModel.bulkCreate(data, { updateOnDuplicate: attributesArr });

  const findAllBy = (attributesArr, search) =>
    userAccountOrganisationModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    userAccountOrganisationModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, accountId, userOrganisationId) =>
    userAccountOrganisationModel.update(data, {
      where: { accountId, userOrganisationId },
    });

  const updateById = (data, id) =>
    userAccountOrganisationModel.update(data, {
      where: { id },
    });

  const findUserAccountOrgByUserIdOrgId = (userOrgId) =>
    userAccountOrganisationModel.findAll({
      attributes: ['id', 'accountId'],
      subQuery: false,
      where: { userOrganisationId: userOrgId, isActive: true },
      include: [
        {
          where: { accountAddress: { [Op.ne]: null }, isActive: true },
          attributes: ['accountAddress', 'networkId', 'source'],
          required: true,
          model: accountModel,
        },
        {
          attributes: ['id', 'organisationId', 'role_id', 'status'],
          where: { isActive: true },
          model: userOrganisationModel,
          required: true,
          include: [
            { where: { isActive: true }, model: userModel, attributes: ['id', 'walletAddress', 'name', 'email'] },
            { where: { isActive: true }, model: roleMasterModel, attributes: ['role'] },
          ],
        },
      ],
    });

  const findSignersByAccountIdOrganisationId = (accountId, organisationId) =>
    userAccountOrganisationModel.findAll({
      where: { accountId, isActive: true },
      attributes: ['id'],
      include: [
        {
          attributes: ['id', 'status'],
          where: { isActive: true, organisationId },
          model: userOrganisationModel,
          required: true,
          include: [
            {
              where: { isActive: true },
              model: userModel,
              required: true,
              attributes: ['id', 'walletAddress', 'name', 'email'],
            },
            {
              model: roleMasterModel,
              required: true,
              attributes: ['role'],
            },
          ],
        },
        {
          attributes: ['id', 'networkId', 'accountAddress'],
          where: { isActive: 1 },
          model: accountModel,
          required: true,
        },
      ],
    });

  const findSignersByUserIdOrganisationId = (userId, organisationId) =>
    userAccountOrganisationModel.findAll({
      where: { isActive: true },
      attributes: ['id'],
      include: [
        {
          attributes: ['id'],
          where: { isActive: true, organisationId },
          model: userOrganisationModel,
          required: true,
          include: [
            {
              where: { isActive: true, id: userId },
              model: userModel,
              required: true,
              attributes: ['id', 'walletAddress', 'name', 'email'],
            },
            {
              model: roleMasterModel,
              required: true,
              attributes: ['role'],
            },
          ],
        },
        {
          attributes: ['id', 'networkId', 'accountAddress'],
          where: { isActive: 1 },
          model: accountModel,
          required: true,
        },
      ],
    });

  const findSignersByUserIdAccountIdOrganisationId = (userId, accountId, organisationId) =>
    userAccountOrganisationModel.findAll({
      where: { isActive: true, accountId },
      attributes: ['id'],
      include: [
        {
          attributes: ['id'],
          where: { isActive: true, organisationId },
          model: userOrganisationModel,
          required: true,
          include: [
            {
              where: { isActive: true, id: userId },
              model: userModel,
              required: true,
              attributes: ['id', 'walletAddress', 'name', 'email'],
            },
            {
              model: roleMasterModel,
              required: true,
              attributes: ['role'],
            },
          ],
        },
        {
          attributes: ['id', 'networkId', 'accountAddress'],
          where: { isActive: 1 },
          model: accountModel,
          required: true,
        },
      ],
    });

  const findInvitationAcceptedSignersByUserIdAccountId = (userId, accountId) =>
    userAccountOrganisationModel.findAll({
      where: { isActive: true, accountId },
      attributes: ['id'],
      include: [
        {
          attributes: ['id', 'status'],
          where: { isActive: true, status: 'CREATED' },
          model: userOrganisationModel,
          required: true,
          include: [
            {
              where: { isActive: true, id: userId },
              model: userModel,
              required: true,
              attributes: ['id', 'walletAddress', 'name', 'email'],
            },
            {
              model: roleMasterModel,
              required: true,
              attributes: ['role'],
            },
          ],
        },
        {
          attributes: ['id', 'networkId', 'accountAddress'],
          where: { isActive: 1 },
          model: accountModel,
          required: true,
        },
      ],
    });

  // show deactive statuses also while importing
  const findAccountsByWalletAddress = (walletAddress) =>
    userAccountOrganisationModel.findAll({
      attributes: ['id', 'accountId'],
      subQuery: false,
      // put isActive query later when data is proper
      where: { '$user_organisation.user.wallet_address$': walletAddress },
      include: [
        {
          where: { accountAddress: { [Op.ne]: null }, isActive: true },
          attributes: ['accountAddress', 'networkId'],
          required: true,
          model: accountModel,
        },
        {
          attributes: ['id', 'organisationId', 'role_id'],
          model: userOrganisationModel,
          where: { isActive: true },
          include: [
            { model: userModel, attributes: ['walletAddress', 'name', 'email'] },
            { model: roleMasterModel, attributes: ['role'] },
          ],
        },
      ],
    });

  // show deactive statuses also while importing
  const findAccountsByOrgId = (organisationId) =>
    userAccountOrganisationModel.findAll({
      attributes: ['id', 'accountId'],
      where: { isActive: true },
      subQuery: false,
      include: [
        {
          where: { accountAddress: { [Op.ne]: null }, isActive: true },
          attributes: ['accountAddress', 'networkId', 'source'],
          required: true,
          model: accountModel,
        },
        {
          attributes: ['id', 'organisationId', 'role_id'],
          model: userOrganisationModel,
          where: { organisationId, isActive: true },
          required: true,
          include: [
            { model: userModel, attributes: ['walletAddress', 'name', 'email'] },
            { model: roleMasterModel, attributes: ['role'] },
          ],
        },
      ],
    });

  const findAccountByUserIdOrgId = (userOrganisationId, accountId) =>
    userAccountOrganisationModel.findOne({
      attributes: ['id'],
      where: {
        userOrganisationId,
        accountId,
        isActive: true,
      },
      include: [
        {
          model: accountModel,
          attributes: ['networkId'],
        },
      ],
    });

  const findUsersByAccountId = (accountId) =>
    userAccountOrganisationModel.findAll({
      where: { accountId },
      attributes: ['id', 'accountId'],
      include: {
        attributes: ['id'],
        where: { isActive: true },
        model: userOrganisationModel,
        required: true,
        include: [
          {
            where: { isActive: true },
            model: userModel,
            required: true,
            attributes: ['id', 'walletAddress', 'name', 'email'],
          },
          {
            where: { isActive: true },
            model: organisationModel,
            required: true,
            attributes: ['id', 'logo', 'name', 'slug'],
          },
        ],
      },
    });

  const findAccountsByOrganisationId = (organisationId) =>
    userAccountOrganisationModel.findAll({
      where: { '$user_organisation.organisation_id$': organisationId, isActive: true },
      attributes: ['accountId'],
      raw: true,
      group: ['accountId'],
      include: [
        {
          attributes: ['organisation_id'],
          where: { isActive: true, organisationId },
          model: userOrganisationModel,
          required: true,
        },
        {
          attributes: ['id'],
          where: { isActive: true, accountAddress: { [Op.ne]: null } },
          model: accountModel,
          required: true,
        },
      ],
    });

  const findAccountAddressesByOrganisationId = (organisationId) =>
    userAccountOrganisationModel.findAll({
      where: { '$user_organisation.organisation_id$': organisationId, isActive: true },
      attributes: ['accountId'],
      include: [
        {
          attributes: ['organisation_id'],
          where: { isActive: true, organisationId },
          model: userOrganisationModel,
          required: true,
        },
        {
          attributes: ['id', 'accountAddress', 'networkId'],
          where: { isActive: true, accountAddress: { [Op.ne]: null } },
          model: accountModel,
          required: true,
        },
      ],
    });

  const findUsersByAccountIdOrganisationId = (accountId, organisationId) =>
    userAccountOrganisationModel.findAll({
      where: { accountId },
      attributes: ['id', 'accountId'],
      include: [
        {
          attributes: ['id', 'status'],
          where: { isActive: true, organisationId },
          model: userOrganisationModel,
          required: true,
          include: [
            {
              where: { isActive: true },
              model: userModel,
              required: true,
              attributes: ['id', 'walletAddress', 'name', 'email'],
            },
            {
              model: roleMasterModel,
              required: true,
              attributes: ['role'],
            },
          ],
        },
        {
          attributes: ['id', 'networkId'],
          where: { isActive: true },
          model: accountModel,
          required: true,
        },
      ],
    });

  const findUsersByAccountAddressNetworkIdOrganisationId = (sequelizeObj, organisationId) =>
    userAccountOrganisationModel.findAll({
      attributes: ['id', 'accountId'],
      include: [
        {
          attributes: ['id'],
          where: { isActive: true, organisationId },
          model: userOrganisationModel,
          required: true,
          include: [
            {
              where: { isActive: true },
              model: userModel,
              required: true,
              attributes: ['id', 'walletAddress', 'name', 'email'],
            },
            {
              model: roleMasterModel,
              required: true,
              attributes: ['role'],
            },
          ],
        },
        {
          attributes: ['id', 'networkId'],
          where: { [Op.or]: sequelizeObj },
          model: accountModel,
          required: true,
        },
      ],
    });

  const findUsersByUserIdAccountIdOrganisationId = (userId, accountId, organisationId) =>
    userAccountOrganisationModel.findOne({
      where: { accountId, isActive: true },
      attributes: ['id'],
      include: [
        {
          attributes: ['id'],
          where: { isActive: 1, organisationId },
          model: userOrganisationModel,
          required: true,
          include: [
            {
              where: { isActive: true, id: userId },
              model: userModel,
              required: true,
              attributes: ['id', 'walletAddress', 'name', 'email'],
            },
            {
              model: roleMasterModel,
              required: true,
              attributes: ['role'],
            },
          ],
        },
        {
          attributes: ['id', 'networkId', 'accountAddress'],
          where: { isActive: 1 },
          model: accountModel,
          required: true,
        },
      ],
    });

  const findSignersByUserIdOrganisationIdNetworkId = (userId, organisationId, networkId) =>
    userAccountOrganisationModel.findAll({
      where: { isActive: true },
      attributes: ['id'],
      include: [
        {
          attributes: ['id'],
          where: { isActive: true, organisationId },
          model: userOrganisationModel,
          required: true,
          include: [
            {
              where: { isActive: true, id: userId },
              model: userModel,
              required: true,
              attributes: ['id', 'walletAddress', 'name', 'email'],
            },
            {
              model: roleMasterModel,
              required: true,
              attributes: ['role'],
            },
          ],
        },
        {
          attributes: ['id', 'networkId', 'accountAddress'],
          where: { isActive: 1, networkId },
          model: accountModel,
          required: true,
        },
      ],
    });

  return {
    bulkCreate,
    bulkUpdate,
    create,
    findAccountAddressesByOrganisationId,
    findAccountByUserIdOrgId,
    findAccountsByOrganisationId,
    findAccountsByOrgId,
    findAccountsByWalletAddress,
    findAllBy,
    findBy,
    findInvitationAcceptedSignersByUserIdAccountId,
    findSignersByAccountIdOrganisationId,
    findSignersByUserIdAccountIdOrganisationId,
    findSignersByUserIdOrganisationId,
    findSignersByUserIdOrganisationIdNetworkId,
    findUserAccountOrgByUserIdOrgId,
    findUsersByAccountAddressNetworkIdOrganisationId,
    findUsersByAccountId,
    findUsersByAccountIdOrganisationId,
    findUsersByUserIdAccountIdOrganisationId,
    update,
    updateById,
  };
});
