const { services, sequelize, logger } = require('../factory');

describe('Seed Data', () => {
  it('Database Migration', async () => {
    await sequelize.sync({ force: true });
    const roleManagementService = services('roleManagementService');
    const adminRole = await roleManagementService.addRole({ role: 'ADMIN' });
    await roleManagementService.addRole({ role: 'MODERATOR' });
    await roleManagementService.addPermissions({
      roleId: adminRole.id,
      resource: 'ORGANIZATION',
      permissions: {
        create: true,
        update: true,
        delete: true,
        read: true,
      },
    });
    await roleManagementService.addPermissions({
      roleId: adminRole.id,
      resource: 'ROLE',
      permissions: {
        create: true,
        update: true,
        delete: true,
        read: true,
      },
    });
    logger.info('Tables created');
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
