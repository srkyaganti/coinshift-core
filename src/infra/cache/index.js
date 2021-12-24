const { createClient } = require('redis');

module.exports = ({ logger, config }) => {
  let redisClient;
  const authenticate = async () => {
    redisClient = createClient(config.redis);
    new Promise((resolve, reject) => {
      redisClient.on('connect', () => resolve('Redis connected successfully'));
      redisClient.on('error', (err) => reject(err));
    })
      .then((res) => logger.info(res))
      .catch((err) => {
        logger.error('Error in connecting redis', err);
      });
    await redisClient.connect();
  };

  const save = async (items) => {
    let multiOperation = redisClient.multi();
    items.forEach(
      ({ key, value, expiryInMillis }) =>
        (multiOperation = multiOperation.set(key, value, {
          PX: expiryInMillis,
        }))
    );
    await multiOperation.exec();
  };

  const set = (
    key,
    value,
    expiryInMillis = config.redis.defaultExpiryInMillis
  ) => redisClient.set(key, value, { PX: expiryInMillis });

  const get = (key) => redisClient.get(key);

  return {
    authenticate,
    save,
    set,
    get,
  };
};
