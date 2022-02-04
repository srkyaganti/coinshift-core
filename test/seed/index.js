const { services, sequelize, logger } = require('../factory');

describe('Seed Data', () => {
  it('Database Migration', async () => {
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0;', { raw: true });
    await sequelize.sync({ force: true });
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1;', { raw: true });
    // const roleManagementService = services('roleManagementService');
    // const adminRole = await roleManagementService.addRole({ role: 'ADMIN' });
    // await roleManagementService.addRole({ role: 'MODERATOR' });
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
