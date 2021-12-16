import { define } from "../../../containerHelper";
import { merge, update } from "ramda";

module.exports = define(
  "userOrganizationService",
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
      let { organizations, userId } = data;
      const userExist = await userService.findUserByUserId(userId);
      if (!userExist) {
        logger.info(`User does not exist for given ${userId}`);
        throw new CustomError(
          constants.RUNTIME_ERROR.code,
          constants.RUNTIME_ERROR.status,
          "User does not exists"
        );
      }
      let [organizationArr, userOrganizationArr] = [[], []];
      for (const organization of organizations) {
        organizationArr.push({
          name: organization.name,
          logo: organization.type,
          type: organization.type,
          isActive: 1,
        });
      }
      await transaction(async () => {
        let organizationInstances =
          await organizationService.bulkCreateOrganization(organizationArr);
        for (let organizationInstance of organizationInstances) {
          organizationInstance = organizationInstance.get({ plain: true });
          userOrganizationArr.push({
            userId: userId,
            organizationId: organizationInstance.id,
          });
        }
        await userOrganizationRepository.bulkCreate(userOrganizationArr);
      })();
    };

    return {
      bulkCreate,
    };
  }
);
