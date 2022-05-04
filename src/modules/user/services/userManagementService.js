const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define(
  'userManagementService',
  ({
    userOrganisationRepository,
    constants: { sequelizeSearch, ORGANISATION_STATUS },
    utils,
    logger,
    userRepository,
    roleManagementService,
    userOrganisationService,
  }) => {
    const _transformer = (userDetails) =>
      userDetails.map((userDetail) => ({
        id: userDetail.id,
        role: userDetail.user_organisations[0].role_master.role,
        status: userDetail.user_organisations[0].status,
        walletAddress: userDetail.walletAddress,
        name: userDetail.user_organisations[0].status === ORGANISATION_STATUS.CREATED ? userDetail.name : '',
        email: userDetail.user_organisations[0].status === ORGANISATION_STATUS.CREATED ? userDetail.email : '',
        accounts: userDetail.user_organisations.map((userOrg) => userOrg.user_account_organisations).flat(),
      }));

    const searchUsers = async ({ organisationId, searchParams }) => {
      let result = {};
      const { userSearch, userSearchWithStatus } = sequelizeSearch;
      searchParams.organisationId = organisationId;
      const sequelizeSearchObj = utils.generateSequelizeWhereObj(searchParams, userSearch);
      if (searchParams.status) {
        searchParams.status = searchParams.status.split(',');
        sequelizeSearchObj['$user_organisations.status$'] = { [Op.notIn]: searchParams.status };
      }
      const allUsersList = await userRepository.genericFindAllBy(sequelizeSearchObj);
      let filteredUsersByStatus = [];
      if (searchParams.status) {
        filteredUsersByStatus = await userRepository.genericFindAllBy(utils.generateSequelizeWhereObj(searchParams, userSearchWithStatus));
      }
      result = {
        allUsers: (allUsersList.length && _transformer(allUsersList)) ?? [],
        statusFiltered: filteredUsersByStatus.length ? _transformer(filteredUsersByStatus) : [],
      };
      return result;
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
