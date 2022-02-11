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
  } catch (error) {
    process.exit(0);
  }

  const authenticate = () => {
    if (redisClient.status === 'connecting') {
      logger.info('😇 - Redis connected successfully');
    } else {
      logger.error('😇 - Error while connecting redis');
    }
  };

  return {
    redisClient,
    authenticate,
  };
};
