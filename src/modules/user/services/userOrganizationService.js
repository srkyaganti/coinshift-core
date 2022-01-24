const { define } = require('src/containerHelper');

module.exports = define(
  'userOrganizationService',
  ({
    userOrganizationRepository,
    organizationService,
    logger,
    transactionDecorator: { transaction },
    constants: { ORGANIZATION_STATUS, USER_ROLES },
  }) => {
    const bulkCreate = async (data) => {
      try {
        const organizationResp = [];
        const { organizations, userId } = data;
        const [organizationArr, userOrganizationArr] = [[], []];
        for (const organization of organizations) {
          organizationArr.push({
            name: organization.name,
          });
        }
        const userOrganizations = await transaction(async () => {
          const organizationInstances =
            await organizationService.bulkCreateOrganization(organizationArr);
          for (const organizationInstance of organizationInstances) {
            const { name } = organizationInstance.get({ plain: true });
            organizationResp.push({ id: organizationInstance.id, name });
            userOrganizationArr.push({
              userId,
              organizationId: organizationInstance.id,
              role: USER_ROLES.ADMIN,
              status: ORGANIZATION_STATUS.CREATED,
            });
          }
          await userOrganizationRepository.bulkCreate(userOrganizationArr);
          return organizationResp;
        })();
        return userOrganizations;
      } catch (error) {
        logger.error(`Error whil creating bulk organizations`, error);
        throw error;
      }
    };

    const bulkCreateUserOrganization = (userOrganization) =>
      userOrganizationRepository.bulkCreate(userOrganization);

    const findUserOrganizationByUserIdOrgId = (userIdArr, organizationId) =>
      userOrganizationRepository.findAllBy(['id'], {
        userId: userIdArr,
        organizationId,
      });

    const findAllOrganizationsByUserId = async (userId) => {
      const transformedOrgDetails = [];
      const orgDetails = await userOrganizationRepository.findOrgByUserId(
        userId
      );
      for (let orgDetail of orgDetails) {
        orgDetail = orgDetail.get({ plain: true });
        transformedOrgDetails.push({
          name: orgDetail.organization.name,
          role: orgDetail.role,
          id: orgDetail.id,
          logo: orgDetail.organization.logo,
        });
      }
      return transformedOrgDetails;
    };

    return {
      bulkCreate,
      bulkCreateUserOrganization,
      findUserOrganizationByUserIdOrgId,
      findAllOrganizationsByUserId,
    };
  }
);
