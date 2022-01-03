const { services, sequelize, logger } = require('../factory');

describe('Seed Data', () => {
  it('Create table', async () => {
    await sequelize.sync({ force: true });
    logger.info('Tables created');
  });
  it('Token Seed Data', async () => {
    const networkTokenJobService = services('networkTokenJobService');
    // Generate new signing key from FE using wallet address
    await networkTokenJobService.init();
  });
});
