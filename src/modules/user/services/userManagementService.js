const { define } = require('src/containerHelper');
const { loggers } = require('winston');

module.exports = define(
  'userManagementService',
  ({
    userOrganizationRepository,
    logger,
    roleManagementService,
    userOrganizationService,
    CustomError,
    utils,
    constants: { rules, RUNTIME_ERROR },
  }) => {
    const _transformer = (userDetails) =>
      userDetails.map((userDetail) => ({
        id: userDetail.user.id,
        role: userDetail.role_master.role,
        status: userDetail.status,
        walletAddress: userDetail.user.walletAddress,
        name: userDetail.user.name,
        email: userDetail.user.email,
      }));

    const getAllUsersByOrgId = async (data) => {
      const { organizationId } = data;
      const userDetails = await userOrganizationRepository.findAllUsersByOrgId(organizationId);
      return _transformer(userDetails);
    };

    const updateRole = async (data) => {
      const { loggedInUserId, userId, newRole, organizationId } = data;
      const { roleName: currentRole } = await userOrganizationService.findRoleByUserIdOrgId(userId, organizationId);
      logger.info(`${loggedInUserId} is changing the role of ${userId} from ${currentRole} to ${newRole} of organizationId ${organizationId}`);
      const role = await roleManagementService.getRoleByRoleName(newRole);
      const roleId = role?.id;
      await userOrganizationRepository.update({ roleId }, organizationId, userId);
    };

    return {
      getAllUsersByOrgId,
      updateRole,
    };
  }
);
