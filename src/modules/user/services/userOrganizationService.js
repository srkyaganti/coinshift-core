const { define } = require('src/containerHelper');

module.exports = define(
  'userOrganizationService',
  ({
    userOrganizationRepository,
    organizationService,
    transactionDecorator: { transaction },
    constants: { ORGANIZATION_STATUS },
  }) => {
    const bulkCreate = async (data) => {
      const organizationResp = [];
      const { organizations, userId } = data;
      const [organizationArr, userOrganizationArr, organizationDataMap] = [
        [],
        [],
        new Map(),
      ];
      for (const organization of organizations) {
        organizationDataMap.set(organization.name, organization);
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
            role: organizationDataMap.get(name)?.role,
            status: ORGANIZATION_STATUS.CREATED,
          });
        }
        await userOrganizationRepository.bulkCreate(userOrganizationArr);
        return organizationResp;
      })();
      return userOrganizations;
    };

    const bulkCreateUserOrganization = (userOrganization) =>
      userOrganizationRepository.bulkCreate(userOrganization);

    const findUserOrganizationByUserIdOrgId = (userIdArr, organizationId) =>
      userOrganizationRepository.findAllBy(['id'], {
        userId: userIdArr,
        organizationId,
      });

    return {
      bulkCreate,
      bulkCreateUserOrganization,
      findUserOrganizationByUserIdOrgId,
    };
  }
);
