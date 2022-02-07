const { define } = require('src/containerHelper');

module.exports = define(
  'userOrganizationService',
  ({
    userOrganizationRepository,
    organizationService,
    logger,
    transactionDecorator: { transaction },
    constants: { ORGANIZATION_STATUS, USER_ROLES, RUNTIME_ERROR, cacheKeys, CACHE_EXPIRY },
    CustomError,
    roleManagementService,
    userUtilService,
    cache,
  }) => {
    const findAllOrganizationsByUserId = async (userId) => {
      const transformedOrgDetails = [];
      const orgDetails = await userOrganizationRepository.findNonPendingOrgInvitationByUserId(userId);
      for (let orgDetail of orgDetails) {
        orgDetail = orgDetail.get({ plain: true });
        transformedOrgDetails.push({
          name: orgDetail.organization.name,
          role: orgDetail.role,
          id: orgDetail.id,
          logo: orgDetail.organization.logo,
          status: orgDetail.status === 'CREATED' ? 'ADMIN' : orgDetail.status,
          organizationId: orgDetail.organizationId,
          userId: orgDetail.userId,
        });
      }
      return transformedOrgDetails;
    };

    const bulkCreate = async (data) => {
      try {
        const adminRole = await roleManagementService.getRoleByRoleName(USER_ROLES.ADMIN);
        const organizationResp = [];
        const { organizations, userId } = data;
        const [organizationArr, orgNames, userOrganizationArr] = [[], [], []];
        const [organizationMap, userOrgMap] = [new Map(), new Map()];
        const alreadyCreatedUserOrg = await findAllOrganizationsByUserId(userId);
        for (const organization of organizations) {
          orgNames.push(organization.name);
          organizationMap.set(organization.name, { name: organization.name });
        }
        const alreadyCreatedOrg = await organizationService.findAllOrgByName(orgNames);
        for (let org of alreadyCreatedOrg) {
          org = org.get({ plain: true });
          organizationMap.has(org.name) && organizationMap.delete(org.name);
        }
        for (const organization of organizationMap.values()) {
          organizationArr.push(organization);
        }
        for (const userOrg of alreadyCreatedUserOrg) {
          userOrgMap.set(`${userOrg.userId}#${userOrg.orgId}`, { userId, organizationId: userOrg.id, name: userOrg.name });
        }
        const userOrganizations = await transaction(async () => {
          const organizationInstances = await organizationService.bulkCreateOrganization(organizationArr);
          for (const organizationInstance of organizationInstances) {
            userOrgMap.set(`${userId}#${organizationInstance.id}`, {
              userId,
              organizationId: organizationInstance.id,
              name: organizationInstance.name,
            });
          }
          for (const userOrg of alreadyCreatedUserOrg) {
            if (userOrgMap.has(`${userOrg.userId}#${userOrg.organizationId}`)) {
              userOrgMap.delete(`${userOrg.userId}#${userOrg.organizationId}`);
              organizationResp.push({ organizationId: userOrg.organizationId, name: userOrg.name });
            }
          }
          for (const userOrg of userOrgMap.values()) {
            userOrganizationArr.push({
              userId: userOrg.userId,
              organizationId: userOrg.organizationId,
              name: userOrg.name,
              roleId: adminRole?.id,
              status: ORGANIZATION_STATUS.CREATED,
            });
            organizationResp.push({ organizationId: userOrg.organizationId, name: userOrg.name });
          }
          await userOrganizationRepository.bulkCreate(userOrganizationArr);
          return organizationResp;
        })();
        return userOrganizations;
      } catch (error) {
        logger.error(`Error while creating bulk organizations`, error);
        throw error;
      }
    };

    const bulkCreateUserOrganization = (userOrganization) => userOrganizationRepository.bulkCreate(userOrganization);

    const findRoleByUserIdOrgId = async (userId, organizationId) => {
      let userOrg = await userOrganizationRepository.findRoleByUserIdOrgId(userId, organizationId);
      if (!userOrg) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'User Org not found');
      }
      userOrg = userOrg.get({ plain: true });
      return { roleId: userOrg.role_id, roleName: userOrg.role_master.role };
    };

    const findUserOrganizationByOrgId = (organizationId) => userOrganizationRepository.findAllBy(['id', 'status'], { organizationId });

    const acceptInvitation = async (userId, organizationId) => {
      let userOrg = await userOrganizationRepository.findBy(['id', 'status'], { userId, organizationId });
      if (!userOrg) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'User Org not found');
      }
      userOrg = userOrg.get({ plain: true });
      if (userOrg.status === ORGANIZATION_STATUS.ACCEPTED) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Invitation is already accepted for the organization');
      }
      await userOrganizationRepository.update({ status: ORGANIZATION_STATUS.ACCEPTED }, organizationId, userId);
    };

    const createUserOrganization = async (data) => {
      const adminRole = await roleManagementService.getRoleByRoleName(USER_ROLES.ADMIN);
      const { organizationName, userId } = data;
      const organizationCreated = await organizationService.createOrganization({ name: organizationName });
      await userOrganizationRepository.create({
        organizationId: organizationCreated.id,
        userId,
        roleId: adminRole?.id,
        status: ORGANIZATION_STATUS.CREATED,
      });
      return { organizationId: organizationCreated.id, name: organizationName };
    };

    const sendInvitation = async (data) => {
      const { organizationId, userIds } = data;
      const bulkSendInviteArr = userIds.map((userId) => ({ organizationId, userId, status: ORGANIZATION_STATUS.INVITED }));
      await userOrganizationRepository.bulkUpdate(bulkSendInviteArr);
    };

    const findUserOrgByUserIdOrgId = (userId, organizationId) => userOrganizationRepository.findBy(['id'], { userId, organizationId });

    const generateToken = async (data) => {
      const { organizationId, user } = data;
      const roleDetail = await findRoleByUserIdOrgId(user.id, organizationId);
      const organizationDetail = await organizationService.findOrganizationByOrganizationId(organizationId);
      await cache.set(
        cacheKeys.userInfo(user.id),
        JSON.stringify({ ...user, organization: organizationDetail, role: roleDetail }),
        CACHE_EXPIRY.USER_TOKEN_EXPIRY
      );
      return userUtilService.generateUserToken({ ...user, organization: organizationDetail, role: roleDetail });
    };

    return {
      bulkCreate,
      bulkCreateUserOrganization,
      findRoleByUserIdOrgId,
      findAllOrganizationsByUserId,
      acceptInvitation,
      createUserOrganization,
      findUserOrganizationByOrgId,
      sendInvitation,
      findUserOrgByUserIdOrgId,
      generateToken,
    };
  }
);
