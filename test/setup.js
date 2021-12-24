const { resolve } = require('src/container');

const sequelize = resolve('sequelize');
const logger = resolve('logger');

before(async () => {
  try {
    logger.silent = true;
    await sequelize.sequelize.sync({ force: true });
    logger.info('Tables created');
  } catch (error) {
    logger.error('Error in setting up database', error);
  }
});
