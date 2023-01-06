const { omit } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define('userOrganisationRepository', ({ sequelize, constants: { ORGANISATION_STATUS } }) => {
  const userOrganisationModel = sequelize.user_organisation;
  const organisationModel = sequelize.organisation;
  const userModel = sequelize.user;
  const roleMasterModel = sequelize.role_master;

  const create = (data) => userOrganisationModel.create(data);

  const bulkCreate = (data) => userOrganisationModel.bulkCreate(data, { ignoreDuplicates: true });

  const bulkUpdate = (data) => userOrganisationModel.bulkCreate(data, { updateOnDuplicate: ['status'] });

  const bulkUpdateAttributes = (data, attributes) => userOrganisationModel.bulkCreate(data, { updateOnDuplicate: attributes });

  const findAllBy = (attributesArr, search) =>
    userOrganisationModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findCount = (whereClause) =>
    userOrganisationModel.count({
      where: whereClause,
    });

  const findBy = (attributesArr, search) =>
    userOrganisationModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, organisationId, userId) => userOrganisationModel.update(data, { where: { userId, organisationId } });

  const findNonPendingOrgInvitationByUserId = (userId) =>
    userOrganisationModel.findAll({
      attributes: ['id', 'userId', 'organisationId', 'role_id', 'status'],
      where: {
        userId,
        isActive: 1,
        status: Object.values(omit([ORGANISATION_STATUS.PENDING, ORGANISATION_STATUS.REJECTED], ORGANISATION_STATUS)),
      },
      include: [
        { model: userModel, as: 'created_by_user', attributes: ['name'] },
        { model: organisationModel, attributes: ['name', 'logo', 'type', 'slug'], where: { isActive: 1 } },
        {
          model: roleMasterModel,
          attributes: ['role'],
          where: {
            isActive: 1,
          },
        },
      ],
    });

  const findNonPendingUserInOrgByWalletAddress = ({ organisationId, walletAddress }) =>
    userOrganisationModel.findAll({
      where: {
        organisationId,
        isActive: 1,
        status: ORGANISATION_STATUS.CREATED,
      },
      include: [
        {
          model: userModel,
          attributes: ['id', 'name', 'walletAddress', 'email'],
          where: {
            isActive: 1,
            walletAddress,
          },
        },
        {
          model: roleMasterModel,
          attributes: ['role'],
          where: { isActive: 1 },
        },
      ],
    });

  const findAllUsersByOrgId = async (organisationId) =>
    userOrganisationModel.findAll({
      where: { organisationId, isActive: 1 },
      attributes: ['role_id', 'status'],
      include: [
        {
          model: userModel,
          attributes: ['id', 'walletAddress', 'name', 'email'],
          where: {
            isActive: 1,
          },
        },
        {
          model: roleMasterModel,
          attributes: ['role'],
          where: {
            isActive: 1,
          },
        },
      ],
    });

  const findRoleByUserIdOrgId = (userId, organisationId) =>
    userOrganisationModel.findOne({
      subQuery: false,
      where: { userId, organisationId, isActive: 1 },
      attributes: ['role_id'],
      include: [
        {
          model: roleMasterModel,
          attributes: ['role'],
          where: {
            isActive: 1,
          },
        },
      ],
    });

  const findOrgByUserIdOrgSlug = (userId, slug) =>
    userOrganisationModel.findOne({
      subQuery: false,
      where: { userId, '$organisation.slug$': slug },
      attributes: ['id', 'status'],
      include: [{ model: organisationModel, attributes: ['id'], where: { isActive: 1 } }],
    });

  return {
    create,
    bulkCreate,
    bulkUpdate,
    bulkUpdateAttributes,
    findAllBy,
    update,
    findBy,
    findNonPendingOrgInvitationByUserId,
    findAllUsersByOrgId,
    findRoleByUserIdOrgId,
    findOrgByUserIdOrgSlug,
    findCount,
    findNonPendingUserInOrgByWalletAddress,
  };
});
