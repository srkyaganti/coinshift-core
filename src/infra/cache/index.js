const container = require("../../../container");
const { logger, config } = container.cradle;
const { createClient, createCluster } = require("redis");

redisClient = createClient(config.redisConfig);

redisClient.on("connect", () => logger.info("Redis redisClient connected"));
redisClient.on("error", function (err) {
  logger.error("Redis Connection Error ", err);
});

const save = async (items) => {
  let multiOperation = redisClient.multi();
  items.forEach(
    ({ key, value, expiryInMillis }) =>
      (multiOperation = multiOperation.set(key, value, { PX: expiryInMillis }))
  );
  await multiOperation.exec();
};

const setKey = async (key, value) => {
  await redisClient.set(key, value);
};

const getKey = async (key) => {
  await redisClient.get(key);
};

module.exports = {
  redisClient,
  save,
  setKey,
  getKey
};