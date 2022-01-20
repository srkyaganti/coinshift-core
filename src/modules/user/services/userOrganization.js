const { define } = require('src/containerHelper');
const { mergeLeft } = require('ramda');

module.exports = define(
  'userOrganizationService',
  ({
    userOrganizationRepository,
    organizationService,
    transactionDecorator: { transaction },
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
          isActive: 1,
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
            status: 'CREATED',
            isActive: 1,
          });
        }
        await userOrganizationRepository.bulkCreate(userOrganizationArr);
        return organizationResp;
      })();
      return userOrganizations;
    };

    return {
      bulkCreate,
    };
  }
);
