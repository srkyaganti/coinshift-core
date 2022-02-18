const { services, repositories, sequelize, logger, constants } = require('../factory');

describe('Seed Data', () => {
  it('Database Migration', async () => {
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0;', { raw: true });
    await sequelize.sync({ force: true });
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1;', { raw: true });
    await logger.info('Tables created');
  });

  it('Seed Data', async () => {
    const roleManagementService = services('roleManagementService');
    const userService = services('userService');
    const userOrganizationRepository = repositories('userOrganizationRepository');
    const userAdditionalInfoRepository = repositories('userAdditionalInfoRepository');
    const resourceActionRepository = repositories('resourceActionRepository');
    const organizationRepository = repositories('organizationRepository');
    const userOrganizationService = services('userOrganizationService');
    const users = [
      { walletAddress: '0x3F4b530459CCeFDb26E37e8fc6338e1DCbdDc447', name: 'Vikram', user_additional_info: { isAuthenticated: 1, isVerified: 0 } },
    ];
    const usersCreated = await userService.bulkCreateUsers(users);
    const adminUserId = usersCreated[0]?.id;
    const mixin = { createdBy: adminUserId, updatedBy: adminUserId };
    await userService.updateUser(mixin, adminUserId);
    await roleManagementService.addRole({ role: constants.USER_ROLES.SUPER_ADMIN, mixin });
    await roleManagementService.addRole({ role: constants.USER_ROLES.ADMIN, mixin });
    const userOrganization = await userOrganizationService.createUserOrganization({ organizationName: 'COINSHIFT', userId: adminUserId });
    const { organizationId } = userOrganization;
    await userOrganizationRepository.update(mixin, organizationId, adminUserId);
    await organizationRepository.update(mixin, organizationId);
    await userAdditionalInfoRepository.update(mixin, adminUserId);
    await roleManagementService.addResources([
      { resourceName: 'RBAC', resourceActions: [{ actionName: 'ADD_ROLE', actionType: 'CREATE', allowedFields: ['*'] }] },
      { resourceName: 'RBAC', resourceActions: [{ actionName: 'LIST_ROLES', actionType: 'LIST', allowedFields: ['*'] }] },
      { resourceName: 'ORGANIZATION', resourceActions: [{ actionName: 'CHANGE_ROLE', actionType: 'UPDATE', allowedFields: ['*'] }] },
    ]);
    const addRoleResourceAction = await resourceActionRepository.findBy(['id'], { actionName: 'ADD_ROLE' });
    const listRoleResourceAction = await resourceActionRepository.findBy(['id'], { actionName: 'LIST_ROLES' });
    const changeRoleResourceAction = await resourceActionRepository.findBy(['id'], { actionName: 'CHANGE_ROLE' });
    const roleObj = await roleManagementService.getRoleByRoleName(constants.USER_ROLES.SUPER_ADMIN);
    await roleManagementService.assignResourceToRole({
      roleId: roleObj.id,
      resources: [addRoleResourceAction.id, listRoleResourceAction.id, changeRoleResourceAction.id],
    });
    logger.info('Seed Data created');
  });

  it('Sync Network Token', async () => {
    const networkTokenJobService = services('networkTokenJobService');
    await networkTokenJobService.init();
  });

  it('Sync Network Token Prices', async () => {
    const syncTokenPricesJob = services('syncTokenPricesJob');
    await syncTokenPricesJob.init();
  });
});
