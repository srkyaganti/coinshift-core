const { services, sequelize, logger } = require('../factory');

describe('Seed Data', () => {
  it('Database Migration', async () => {
    await sequelize.sync({ force: true });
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
