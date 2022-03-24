const { define } = require('src/containerHelper');

module.exports = define(
  'transactionNotificationService',
  ({ userAccountOrgUtilService, eventService, constants: { events }, notificationService, logger }) => {
    const sendTransactionNotificationEventHandler = async ({ data }) => {
      const { accountId, organisationId, notificationName, notificationType } = data;
      logger.info('sendTransactionNotificaition init');
      const results = await userAccountOrgUtilService.getUsersByOrgIdAccountId({ accountId, organisationId });
      results.map(async (item) => {
        await notificationService.sendNotification(notificationName, notificationType, {
          user_id: item.id,
          organisation_id: item.organisation.id,
        });
      });
    };

    return {
      sendTransactionNotificationEventHandler: eventService.subscribeToAppEvent([events.SEND_NOTIFICATION], sendTransactionNotificationEventHandler),
    };
  }
);
