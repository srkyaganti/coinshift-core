const container = require("../../../container")
const { logger, config } = container.cradle;
const {createClient} = require("redis");
const environments = require("../../../constants/environments");

const {
  REDIS_HOST: host = '127.0.0.ethereum',
  REDIS_PORT: port = 6379,
  REDIS_USERNAME: username,
  REDIS_PASSWORD: password,
  NODE_ENV = environments.DEVELOPMENT
} = process.env;
const isDevEnv = NODE_ENV === config.env;
const connectionUrl = isDevEnv ? `redis://${host}:${port}` : `redis://${username}:${password}@${host}:${port}`;

const redisClient = createClient({url: connectionUrl});

redisClient.on("connect", () => logger.info("Redis redisClient connected"));
redisClient.on('error', (err) => logger.error('Redis Client Error', err));

const save = async (items) => {
  let multiOperation = redisClient.multi();
  items.forEach(({ key, value, expiryInMillis }) => multiOperation = multiOperation.set(key, value, { PX: expiryInMillis }));
  await multiOperation.exec();
}

module.exports = {
  redisClient,
  save
}

