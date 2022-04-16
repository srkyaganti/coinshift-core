const { define } = require('src/containerHelper');

module.exports = define(
  'transactionNotificationService',
  ({
    userAccountOrgUtilService,
    organisationService,
    transactionOperationService,
    eventService,
    config,
    userService,
    constants: { events, NOTIFICATION_LIST },
    notificationService,
    logger,
  }) => {
    const createTransactionNotificationEventHandler = async ({ eventName, data }) => {
      const { organisation, account, user, notificationType } = data;
      logger.info(`sendTransactionNotificaition init ${JSON.stringify(eventName)} ${JSON.stringify(data)}`);
      const notificationName = NOTIFICATION_LIST[eventName];
      const organisationDetails = await organisationService.findOrgById(organisation.id);
      const userDetails = await userService.findUserByUserId(user.id);
      const networkShortName = config.networks[account.networkId].shortName;
      data.organisation = organisationDetails?.get({ plain: true });
      data.organisationId = organisation.id;
      data.network = { networkShortName };
      const results = await userAccountOrgUtilService.getUsersByOrgIdAccountId({ accountId: account.id, organisationId: organisation.id });
      await Promise.all(
        results.map((item) => {
          data.user = userDetails;
          logger.info(`Notification Data :: ${JSON.stringify({ userId: item.id, ...data })}`);
          return notificationService.sendNotification(notificationName, notificationType, { userId: item.id, ...data });
        })
      );
    };

    const createTransactionConfirmationNotificationEventHandler = async ({ eventName, data }) => {
      const { organisation, account, user, notificationType, transaction } = data;
      logger.info(`sendTransactionNotificaition init ${JSON.stringify(eventName)} ${JSON.stringify(data)}`);
      const notificationName = NOTIFICATION_LIST[eventName];
      const organisationDetails = await organisationService.findOrgById(organisation.id);
      const userDetails = await userService.findUserByUserId(user.id);
      const networkShortName = config.networks[account.networkId].shortName;
      data.organisation = organisationDetails?.get({ plain: true });
      data.organisationId = organisation.id;
      // get transaction operation fiatBalance
      const transactionMap = new Map();
      transactionMap.set(transaction.id, 0);
      await transactionOperationService.getOperationsByTransactionIds([transaction.id], transactionMap);
      data.network = { networkShortName };
      data.transaction.fiatBalance = transactionMap.get(transaction.id);
      const results = await userAccountOrgUtilService.getUsersByOrgIdAccountId({ accountId: account.id, organisationId: organisation.id });
      await Promise.all(
        results.map((item) => {
          data.user = userDetails;
          logger.info(`Notification Data :: ${JSON.stringify({ userId: item.id, ...data })}`);
          return notificationService.sendNotification(notificationName, notificationType, { userId: item.id, ...data });
        })
      );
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
