const { define } = require('src/containerHelper');

module.exports = define(
  'userManagementService',
  ({ userOrganisationRepository, constants: { sequelizeSearch }, utils, logger, userRepository, roleManagementService, userOrganisationService }) => {
    const _transformer = (userDetails) =>
      userDetails.map((userDetail) => ({
        id: userDetail.id,
        role: userDetail.user_organisations[0].role_master.role,
        status: userDetail.user_organisations.status,
        walletAddress: userDetail.walletAddress,
        name: userDetail.name,
        email: userDetail.email,
      }));

    const searchUsers = async ({ organisationId, searchParams }) => {
      const { userSearch } = sequelizeSearch;
      searchParams.organisationId = organisationId;
      const sequelizeSearchParams = utils.generateSequelizeWhereObj(searchParams, userSearch);
      const userList = await userRepository.genericFindAllBy(sequelizeSearchParams);
      return _transformer(userList);
    };

    const updateRole = async (data) => {
      const { loggedInUserId, userId, newRole, organisationId } = data;
      const { roleName: currentRole } = await userOrganisationService.findRoleByUserIdOrgId(userId, organisationId);
      logger.info(`${loggedInUserId} is changing the role of ${userId} from ${currentRole} to ${newRole} of organisationId ${organisationId}`);
      const role = await roleManagementService.getRoleByRoleName(newRole);
      const roleId = role?.id;
      await userOrganisationRepository.update({ roleId }, organisationId, userId);
    };

    return { updateRole, searchUsers };
  }
);
