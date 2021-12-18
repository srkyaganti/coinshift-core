module.exports = () => {
  const cacheProviders = require('../../constants/cacheProviders');

  switch (process.env.CACHE) {
    case cacheProviders.REDIS:
      return require('./redis');
    default:
      return require('./redis');
  }
}