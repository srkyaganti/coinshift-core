const { define } = require('src/containerHelper');
const { mergeLeft } = require('ramda');

module.exports = define(
  'userOrganizationService',
  ({
    userOrganizationRepository,
    userService,
    organizationService,
    transactionDecorator: { transaction },
    CustomError,
    constants,
    logger,
  }) => {
    const bulkCreate = async (data) => {
      const organizationResp = [];
      const { organizations, userId } = data;
      const userExist = await userService.findUserByUserId(userId);
      if (!userExist) {
        logger.info(`User does not exist for given ${userId}`);
        throw new CustomError(
          constants.RUNTIME_ERROR.code,
          constants.RUNTIME_ERROR.status,
          'User does not exists'
        );
      }
      const [organizationArr, userOrganizationArr] = [[], []];
      for (const organization of organizations) {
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
