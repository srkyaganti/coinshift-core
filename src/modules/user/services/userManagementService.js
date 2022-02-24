const { define } = require('src/containerHelper');

module.exports = define('userManagementService', ({ userOrganisationRepository, logger, roleManagementService, userOrganisationService }) => {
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
    const { organisationId } = data;
    const userDetails = await userOrganisationRepository.findAllUsersByOrgId(organisationId);
    return _transformer(userDetails);
  };

  const updateRole = async (data) => {
    const { loggedInUserId, userId, newRole, organisationId } = data;
    const { roleName: currentRole } = await userOrganisationService.findRoleByUserIdOrgId(userId, organisationId);
    logger.info(`${loggedInUserId} is changing the role of ${userId} from ${currentRole} to ${newRole} of organisationId ${organisationId}`);
    const role = await roleManagementService.getRoleByRoleName(newRole);
    const roleId = role?.id;
    await userOrganisationRepository.update({ roleId }, organisationId, userId);
  };

  return {
    getAllUsersByOrgId,
    updateRole,
  };
});
