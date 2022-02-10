/* eslint-disable */
const Redis = require('ioredis');

module.exports = ({ config, logger }) => {
  let redisClient;
  try {
    if (config.redis.isRedisClusterEnable && config.redis.isRedisClusterEnable === 'true') {
      redisClient = new Redis.Cluster(config.redis.servers);
    } else {
      redisClient = new Redis(config.redis.server);
    }
    logger.info(`Redis connected successfully`);
  } catch (error) {
    logger.error('Failed to connect', error);
    process.exit(0);
  }

  const authenticate = () => {
    return new Promise((resolve, reject) => {
      redisClient.on('connect', () => resolve('Redis connected successfully'));
      redisClient.on('error', () => resolve('Error while connecting redis'));
    });
  };

  return {
    redisClient,
    authenticate,
  };
};
