/**
 * We want to start here so we can manage other infrastructure
 * database
 * redis
 * cron service
 * event service
 * express server
 * logger
 */
module.exports = ({
  server,
  sequelize,
  logger,
  ioredis,
  cronService,
  eventService,
  notificationInitService,
  databaseHooksRegistryService,
  safeWebhookConsumer,
}) => ({
  start: () =>
    Promise.resolve()
      .then(sequelize.authenticate())
      .then(sequelize.authenticate())
      .then(databaseHooksRegistryService.registerAndAddHooks())
      .then(ioredis.authenticate())
      .then(cronService.init())
      .then(eventService.init())
      .then(notificationInitService.init())
      .then(safeWebhookConsumer.init())
      .then(server.start),
  logger,
});
