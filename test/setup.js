const { resolve } = require('src/container');

const logger = resolve('logger');
const cache = resolve('cache');

before(async () => {
  try {
    logger.silent = true;
    await cache.authenticate();
  } catch (error) {
    logger.error('Error in setting up database', error);
  }
});
