const Redis = require('ioredis');

module.exports = ({ logger, config }) => {
  let redisClient;
  const authenticate = async () => {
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
  };

  const save = async (items) => {
    let multiOperation = redisClient.multi();
    items.forEach(({ key, value, expiryInMillis }) => {
      multiOperation = multiOperation.set(key, value, {
        PX: expiryInMillis,
      });
    });
    await multiOperation.exec();
  };

  const expire = (key, expiryInMilliseconds = config.redis.defaultExpiryInMillis) => redisClient.pexpire(key, expiryInMilliseconds);

  const set = async (key, value, expiryInMillis) => {
    await redisClient.set(key, value);
    await expire(key, expiryInMillis);
  };

  const get = (key) => redisClient.get(key);

  return {
    authenticate,
    save,
    set,
    get,
  };
};
