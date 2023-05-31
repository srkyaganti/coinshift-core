require('dotenv').config();
const { sequelize, ioredis } = require('../factory');

describe('new seed data ( trust me its final ) ', async () => {
  it.only('fingers crossed', async () => {
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0;', { raw: true });
    await sequelize.sync({ force: true });
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1;', { raw: true });
    await ioredis.redisClient.flushall();
  });
});
