/**
 * We want to start here so we can manage other infrastructure
 * database
 * redis
 * cron service
 * event service
 * express server
 * logger
 */
module.exports = ({ server, sequelize, logger, ioredis, cronService, eventService, notificationInitService }) => ({
  start: () =>
    Promise.resolve()
      .then(sequelize.authenticate())
      .then(ioredis.authenticate())
      .then(cronService.init())
      .then(eventService.initAppEvents())
      .then(notificationInitService.init())
      .then(server.start),
  logger,
});
