module.exports = {
  development: {
    server: {
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT,
    },
    defaultExpiryInMillis: 5 * 60 * 1000, // 5 minutes
    isRedisClusterEnable: process.env.IS_REDIS_CLUSTER_ENABLE,
  },
  local: {
    server: {
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT,
    },
    defaultExpiryInMillis: 5 * 60 * 1000, // 5 minutes
    isRedisClusterEnable: process.env.IS_REDIS_CLUSTER_ENABLE,
  },
  staging: {
    server: {
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT,
    },
    defaultExpiryInMillis: 5 * 60 * 1000, // 5 minutes
    isRedisClusterEnable: process.env.IS_REDIS_CLUSTER_ENABLE,
  },
  production: {
    server: {
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT,
    },
    defaultExpiryInMillis: 5 * 60 * 1000, // 5 minutes
    isRedisClusterEnable: process.env.IS_REDIS_CLUSTER_ENABLE,
  },
  test: {
    server: {
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT,
    },
    defaultExpiryInMillis: 5 * 60 * 1000, // 5 minutes
    isRedisClusterEnable: process.env.IS_REDIS_CLUSTER_ENABLE,
  },
};
