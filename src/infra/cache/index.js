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

module.exports = {
  redisClient,
  save,
};