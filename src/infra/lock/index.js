const { default: Redlock } = require('redlock');

module.exports = ({ ioredis }) => {
  const constructRedisLock = async (config) =>
    new Redlock([ioredis.redisClient], {
      driftFactor: config?.driftFactor || 0.01,
      retryCount: config?.retryCount || 10,
      retryDelay: config?.retryDelay || 200,
      retryJitter: config?.retryJitter || 200,
      automaticExtensionThreshold: config?.retryJitter || 500,
    });

  const lockResource = (redlock, resource, expiryInMilliseconds) => redlock.acquire([resource], expiryInMilliseconds);

  const unlockResource = (redlock) => redlock.release();

  return {
    constructRedisLock,
    lockResource,
    unlockResource,
  };
};
