/**
 * We want to start here so we can manage other infrastructure
 * database
 * memcache
 * express server
 */
module.exports = ({ server, sequelize, logger, cache, cronService, eventService }) => ({
  start: () =>
    Promise.resolve()
      .then(sequelize.connect())
      .then(cache.authenticate())
      .then(cronService.init())
      .then(eventService.initAppEvents())
      .then(server.start),
  logger,
});
