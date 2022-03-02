const { define } = require('src/containerHelper');

module.exports = define(
  'userManagementService',
  ({ userOrganisationRepository, constants: { sequelizeSearch }, logger, userRepository, roleManagementService, userOrganisationService }) => {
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
      const sequelizeSearchParams = {};
      searchParams.organisationId = organisationId;
      for (const [param, value] of Object.entries(searchParams)) {
        const sequelizeField = userSearch[param];
        sequelizeField && (sequelizeSearchParams[sequelizeField.where] = value);
      }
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
