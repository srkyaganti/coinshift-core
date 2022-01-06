module.exports = {
  development: {
    socket: {
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT,
    },
    defaultExpiryInMillis: 5 * 60 * 1000, // 5 minutes
  },
  staging: {
    socket: {
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT,
    },
    defaultExpiryInMillis: 5 * 60 * 1000, // 5 minutes
  },
  production: {
    socket: {
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT,
    },
    defaultExpiryInMillis: 5 * 60 * 1000, // 5 minutes
  },
  test: {
    socket: {
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT,
    },
    defaultExpiryInMillis: 5 * 60 * 1000, // 5 minutes
  },
};
