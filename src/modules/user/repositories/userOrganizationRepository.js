const { omit } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define('userOrganizationRepository', ({ sequelize, constants: { ORGANIZATION_STATUS } }) => {
  const userOrganizationModel = sequelize.user_organization;
  const organizationModel = sequelize.organization;
  const userModel = sequelize.user;
  const roleMasterModel = sequelize.role_master;

  const create = (data) => userOrganizationModel.create(data);

  const bulkCreate = (data) => userOrganizationModel.bulkCreate(data, { ignoreDuplicates: true });

  const bulkUpdate = (data) => userOrganizationModel.bulkCreate(data, { updateOnDuplicate: ['status'] });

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

  const update = (data, organizationId, userId) => userOrganizationModel.update(data, { where: { userId, organizationId } });

  const findNonPendingOrgInvitationByUserId = (userId) =>
    userOrganizationModel.findAll({
      attributes: ['id', 'userId', 'organizationId', 'role_id', 'status'],
      where: {
        userId,
        isActive: 1,
        status: Object.values(omit([ORGANIZATION_STATUS.PENDING, ORGANIZATION_STATUS.REJECTED], ORGANIZATION_STATUS)),
      },
      include: [
        {
          model: organizationModel,
          attributes: ['name', 'logo', 'type'],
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

  const findAllUsersByOrgId = async (organizationId) =>
    userOrganizationModel.findAll({
      where: {
        organizationId,
        isActive: 1,
      },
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

  const findRoleByUserIdOrgId = (userId, organizationId) =>
    userOrganizationModel.findOne({
      subQuery: false,
      where: {
        userId,
        organizationId,
        isActive: 1,
      },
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

  return {
    create,
    bulkCreate,
    bulkUpdate,
    findAllBy,
    update,
    findBy,
    findNonPendingOrgInvitationByUserId,
    findAllUsersByOrgId,
    findRoleByUserIdOrgId,
  };
});
