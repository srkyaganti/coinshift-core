/**
 * We want to start here so we can manage other infrastructure
 * database
 * memcache
 * express server
 */
 module.exports = ({
  server,
  sequelize,
  logger,
  cache,
  cronService
}) => {
  // console.log(containerMiddleware.toString());
  return {
    start: () =>
      Promise.resolve()
        .then(sequelize.sequelize.authenticate())
        // .then(sequelize.sequelize.sync({ force:true })) // for development
        .then(cache.authenticate())
        .then(cronService.init())
        .then(server.start),
    logger: logger
  }
}
