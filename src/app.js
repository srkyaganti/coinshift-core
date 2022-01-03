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
  cronService,
  eventService,
  config,
}) => ({
  start: () =>
    Promise.resolve()
      .then(sequelize.sequelize.authenticate())
      .then(() => {
        if (config.env === 'development' || config.env === 'test') {
          // sequelize.sequelize.sync({ force: true });
        }
      }) // for development
      .then(cache.authenticate())
      .then(cronService.init())
      .then(eventService.initAppEvents())
      .then(server.start),
  logger,
});
