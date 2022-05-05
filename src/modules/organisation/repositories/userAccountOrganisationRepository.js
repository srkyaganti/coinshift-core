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

  const bulkUpdate = (data) => userAccountOrganisationModel.bulkCreate(data, { updateOnDuplicate: ['isActive'] });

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
      attributes: ['id', 'accountId', 'isSigner'],
      subQuery: false,
      where: { userOrganisationId: userOrgId, isActive: true },
      include: [
        {
          where: { accountAddress: { [Op.ne]: null }, isActive: true },
          attributes: ['accountAddress', 'networkId', 'threshold', 'source'],
          required: true,
          model: accountModel,
        },
        {
          attributes: ['id', 'organisationId', 'role_id'],
          where: { isActive: true },
          model: userOrganisationModel,
          required: false,
          include: [
            { where: { isActive: true }, model: userModel, attributes: ['walletAddress', 'name', 'email'] },
            { where: { isActive: true }, model: roleMasterModel, attributes: ['role'] },
          ],
        },
      ],
    });

  const findSignersByAccountIdOrganisationId = (accountId, organisationId) =>
    userAccountOrganisationModel.findAll({
      where: { accountId, isSigner: true, isActive: true },
      attributes: ['id', 'isSigner'],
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
          attributes: ['id', 'threshold', 'networkId', 'accountAddress'],
          where: { isActive: 1 },
          model: accountModel,
          required: true,
        },
      ],
    });

  const findSignersByUserIdOrganisationId = (userId, organisationId) =>
    userAccountOrganisationModel.findAll({
      where: { isSigner: true, isActive: true },
      attributes: ['id', 'isSigner'],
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
          attributes: ['id', 'threshold', 'networkId', 'accountAddress'],
          where: { isActive: 1 },
          model: accountModel,
          required: true,
        },
      ],
    });

  const findSignersByUserIdAccountIdOrganisationId = (userId, accountId, organisationId) =>
    userAccountOrganisationModel.findAll({
      where: { isSigner: true, isActive: true, accountId },
      attributes: ['id', 'isSigner'],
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
          attributes: ['id', 'threshold', 'networkId', 'accountAddress'],
          where: { isActive: 1 },
          model: accountModel,
          required: true,
        },
      ],
    });

  // show deactive statuses also while importing
  const findAccountsByWalletAddress = (walletAddress) =>
    userAccountOrganisationModel.findAll({
      attributes: ['id', 'accountId', 'isSigner'],
      subQuery: false,
      where: { '$user_organisation.user.wallet_address$': walletAddress, isActive: 1 },
      include: [
        {
          where: { accountAddress: { [Op.ne]: null }, isActive: true },
          attributes: ['accountAddress', 'networkId', 'threshold', 'source'],
          required: true,
          model: accountModel,
        },
        {
          attributes: ['id', 'organisationId', 'role_id'],
          model: userOrganisationModel,
          required: false,
          include: [
            { model: userModel, attributes: ['walletAddress', 'name', 'email'] },
            { model: roleMasterModel, attributes: ['role'] },
          ],
        },
      ],
    });

  // show deactive statuses also while importing
  const findAccountsByWalletAddressOrgId = (walletAddress, organisationId) =>
    userAccountOrganisationModel.findAll({
      attributes: ['id', 'accountId', 'isSigner'],
      subQuery: false,
      where: { '$user_organisation.user.wallet_address$': walletAddress, isActive: 1 },
      include: [
        {
          where: { accountAddress: { [Op.ne]: null }, isActive: true },
          attributes: ['accountAddress', 'networkId', 'threshold', 'source'],
          required: true,
          model: accountModel,
        },
        {
          attributes: ['id', 'organisationId', 'role_id'],
          model: userOrganisationModel,
          where: { organisationId },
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
      attributes: ['id', 'isSigner'],
      where: {
        userOrganisationId,
        accountId,
        isActive: true,
      },
      include: [
        {
          model: accountModel,
          attributes: ['threshold', 'networkId'],
        },
      ],
    });

  const findUsersByAccountId = (accountId) =>
    userAccountOrganisationModel.findAll({
      where: { accountId },
      attributes: ['id', 'isSigner', 'accountId'],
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
          attributes: ['id', 'accountAddress'],
          where: { isActive: true, accountAddress: { [Op.ne]: null } },
          model: accountModel,
          required: true,
        },
      ],
    });

  const findUsersByAccountIdOrganisationId = (accountId, organisationId) =>
    userAccountOrganisationModel.findAll({
      where: { accountId },
      attributes: ['id', 'isSigner', 'accountId'],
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
          attributes: ['id', 'threshold', 'networkId'],
          where: { isActive: true },
          model: accountModel,
          required: true,
        },
      ],
    });

  const findUsersByAccountAddressOrganisationId = (accountAddress, organisationId) =>
    userAccountOrganisationModel.findAll({
      attributes: ['id', 'isSigner', 'accountId'],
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
          attributes: ['id', 'threshold', 'networkId'],
          where: { isActive: true, accountAddress },
          model: accountModel,
          required: true,
        },
      ],
    });

  const findUsersByUserIdAccountIdOrganisationId = (userId, accountId, organisationId) =>
    userAccountOrganisationModel.findOne({
      where: { accountId, isActive: true },
      attributes: ['id', 'isSigner'],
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
          attributes: ['id', 'threshold', 'networkId'],
          where: { isActive: 1 },
          model: accountModel,
          required: true,
        },
      ],
    });

  return {
    create,
    bulkCreate,
    bulkUpdate,
    findAllBy,
    findAccountsByWalletAddress,
    update,
    findBy,
    findAccountByUserIdOrgId,
    findUsersByAccountId,
    findUserAccountOrgByUserIdOrgId,
    findUsersByAccountIdOrganisationId,
    findAccountsByOrganisationId,
    findUsersByUserIdAccountIdOrganisationId,
    findSignersByAccountIdOrganisationId,
    findSignersByUserIdOrganisationId,
    findSignersByUserIdAccountIdOrganisationId,
    updateById,
    findAccountsByWalletAddressOrgId,
    findAccountAddressesByOrganisationId,
    findUsersByAccountAddressOrganisationId,
  };
});
