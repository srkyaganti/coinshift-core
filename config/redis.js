module.exports = {
  server: {
    host: process.env.REDIS_HOST,
    port: process.env.REDIS_PORT,
  },
  defaultExpiryInMillis: 5 * 60 * 1000, // 5 minutes
};
