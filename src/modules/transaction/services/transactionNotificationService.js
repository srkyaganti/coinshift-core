const { define } = require('src/containerHelper');

module.exports = define(
  'transactionNotificationService',
  ({ userAccountOrgUtilService, eventService, constants: { events, NOTIFICATION_LIST }, notificationService, logger }) => {
    const createTransactionNotificationEventHandler = async ({ eventName, data }) => {
      const { accountId, organisationId, notificationType } = data;
      logger.info(`sendTransactionNotificaition init ${JSON.stringify(eventName)} ${JSON.stringify(data)}`);
      const notificationName = NOTIFICATION_LIST[eventName];
      const results = await userAccountOrgUtilService.getUsersByOrgIdAccountId({ accountId, organisationId });
      const notificationData = results.map((item) =>
        notificationService.sendNotification(notificationName, notificationType, { user_id: item.id, organisation_id: item.organisation.id })
      );
      await Promise.all(notificationData);
    };

    const createTransactionConfirmationNotificationEventHandler = async ({ eventName, data }) => {
      logger.info(`sendTransactionNotificaition init ${eventName}`);
      const notificationName = NOTIFICATION_LIST[eventName];
      logger.info(`sendTransactionNotificaition init ${JSON.stringify(eventName)} ${JSON.stringify(data)}`);
      // const results = await userAccountOrgUtilService.getUsersByOrgIdAccountId({ accountId, organisationId });
      // const notificationData = results.map((item) =>
      //   notificationService.sendNotification(notificationName, notificationType, { user_id: item.id, organisation_id: item.organisation.id })
      // );
      // await Promise.all(notificationData);
    };

    const sendSafeNotification = async (data) => {
      await eventService.publishAppEvent(events.NOTIFICATION.SAFE.IMPORT_SAFE, data);
    };

    const safeNotificationEventHandler = async ({ eventName, data }) => {
      logger.info(`sendTransactionNotificaition init ${eventName}`);
      const notificationName = NOTIFICATION_LIST[eventName];
      logger.info(`sendTransactionNotificaition init ${JSON.stringify(eventName)} ${JSON.stringify(data)}`);
      // const results = await userAccountOrgUtilService.getUsersByOrgIdAccountId({ accountId, organisationId });
      // const notificationData = results.map((item) =>
      //   notificationService.sendNotification(notificationName, notificationType, { user_id: item.id, organisation_id: item.organisation.id })
      // );
      // await Promise.all(notificationData);
    };

    return {
      sendSafeNotification,
      createTransactionNotificationEventHandler: eventService.subscribeToAppEvent(
        [events.NOTIFICATION.TRANSACTION.CREATE_TRANSACTION, events.NOTIFICATION.TRANSACTION.CREATE_PROPOSAL],
        createTransactionNotificationEventHandler
      ),
      createTransactionConfirmationNotificationEventHandler: eventService.subscribeToAppEvent(
        [
          events.NOTIFICATION.TRANSACTION.APPROVE,
          events.NOTIFICATION.TRANSACTION.REJECT,
          events.NOTIFICATION.TRANSACTION.APPROVE_EXECUTE,
          events.NOTIFICATION.TRANSACTION.REJECT_EXECUTE,
          events.NOTIFICATION.TRANSACTION.PROPOSAL_APPROVE,
          events.NOTIFICATION.TRANSACTION.PROPOSAL_DISCARD,
        ],
        createTransactionConfirmationNotificationEventHandler
      ),
      safeNotificationEventHandler: eventService.subscribeToAppEvent(
        [events.NOTIFICATION.SAFE.IMPORT_SAFE, events.NOTIFICATION.SAFE.CREATE_SAFE],
        safeNotificationEventHandler
      ),
    };
  }
);
