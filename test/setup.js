const { resolve } = require('src/container');

const logger = resolve('logger');
const app = resolve('app');

before(async () => {
  try {
    logger.silent = true;
    await app.start();
  } catch (error) {
    logger.error('Error in setting up database', error);
  }
});
