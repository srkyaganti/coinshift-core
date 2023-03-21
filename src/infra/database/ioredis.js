/* eslint-disable */
const Redis = require('ioredis');

module.exports = ({ config, logger }) => {
  let redisClient;
  try {
    redisClient = new Redis(config.redis.server);
  } catch (error) {
    process.exit(0);
  }

  const authenticate = () => {
    if (redisClient.status === 'connecting') {
      logger.info('Redis connected successfully');
    } else {
      logger.error('Error while connecting redis');
    }
  };

  return {
    redisClient,
    authenticate,
  };
};
