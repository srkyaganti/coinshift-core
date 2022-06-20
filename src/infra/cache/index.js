module.exports = ({ ioredis, config }) => {
  const { redisClient } = ioredis;

  const save = async (items) => {
    let multiOperation = redisClient.multi();
    items.forEach(({ key, value, expiryInMillis }) => {
      multiOperation = multiOperation.set(key, value, { PX: expiryInMillis });
    });
    await multiOperation.exec();
  };

  const expire = (key, expiryInMilliseconds = config.redis.defaultExpiryInMillis) => redisClient.pexpire(key, expiryInMilliseconds);

  const del = (key) => redisClient.del(key);

  // strings
  const set = async (key, value, expiryInMillis) => {
    await redisClient.set(key, value);
    await expire(key, expiryInMillis);
  };

  const get = (key) => redisClient.get(key);

  const exist = (key) => redisClient.exists(key);

  // hashes
  const hset = async (family, key, value, expiryInMilliseconds) => {
    await redisClient.hset(family, key, value);
    await redisClient.expire(key, expiryInMilliseconds);
  };

  const hget = (family, key) => redisClient.hget(family, key);

  const hgetAll = (family) => redisClient.hgetAll(family);

  const hexist = (family, key) => redisClient.hexists(family, key);

  return {
    save,
    set,
    get,
    exist,
    hset,
    hget,
    hgetAll,
    hexist,
    del,
  };
};
