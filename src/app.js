/**
 * We want to start here so we can manage other infrastructure
 * database
 * memcache
 * express server
 */
module.exports = ({ server, sequelize, logger, ioredis, cronService, eventService }) => ({
  start: () =>
    Promise.resolve()
      .then(sequelize.authenticate())
      .then(ioredis.authenticate())
      .then(cronService.init())
      .then(eventService.initAppEvents())
      .then(server.start),
  logger,
});
