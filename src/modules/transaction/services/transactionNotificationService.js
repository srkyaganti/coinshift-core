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
    constants: { events, NOTIFICATION_LIST, ACCOUNT, TRANSACTION },
    notificationService,
    logger,
    organisationAccountService,
  }) => {
    const createTransactionNotificationEventHandler = async ({ eventName, data }) => {
      const { organisation, account, user, notificationType } = data;
      logger.info(`sendTransactionNotificaition init ${JSON.stringify(eventName)} ${JSON.stringify(data)}`);
      const notificationName = NOTIFICATION_LIST[eventName];
      const organisationAccount = await organisationAccountService.findOrganizationAccount(['id', 'accountName'], {
        accountId: account.id,
        organisationId: organisation.id,
        isActive: true,
      });
      account.name = organisationAccount?.accountName ?? ACCOUNT.NAME;
      data.account = account;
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
      let notificationName = NOTIFICATION_LIST[eventName];
      if (
        [
          TRANSACTION.TRANSACTION_TYPES.ADD_OWNER,
          TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER,
          TRANSACTION.TRANSACTION_TYPES.CHANGE_THRESHOLD,
          TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER,
        ].includes(transaction.transactionType)
      ) {
        notificationName = `${transaction.transactionType}_${NOTIFICATION_LIST[eventName]}`;
      }
      const organisationAccount = await organisationAccountService.findOrganizationAccount(['id', 'accountName'], {
        accountId: account.id,
        organisationId: organisation.id,
        isActive: true,
      });
      account.name = organisationAccount?.accountName ?? ACCOUNT.NAME;
      data.account = account;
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

    const sendAllSafeImportedNotification = async (data) => {
      await eventService.publishAppEvent(events.NOTIFICATION.SAFE.ALL_SAFE_IMPORTED, data);
    };
    const allSafeImportedNotificationEventHandler = async ({ eventName, data }) => {
      logger.info(`allSafeImportedNotificationEventHandler init ${eventName} ${JSON.stringify(data)}`);
      const { organisationId, userId, accountIds, notificationType } = data;
      const notificationName = NOTIFICATION_LIST[eventName];
      const userDetails = await userService.findUserByUserId(userId);
      const organisationDetails = await organisationService.findOrgById(organisationId);
      data.organisation = organisationDetails?.get({ plain: true });
      data.numberOfAccounts = accountIds.length;
      data.user = userDetails;
      // const finalResult = [];
      // for (const accountId of accountIds) {
      //   const results = await userAccountOrgUtilService.getUsersByOrgIdAccountId({ accountId, organisationId });
      //   finalResult.concat(results);
      // }
      return notificationService.sendNotification(notificationName, notificationType, { userId: data.userId, ...data });
      // await Promise.all(
      //   finalResult.map((item) => {
      //     data.user = userDetails;
      //     logger.info(`Notification Data :: ${JSON.stringify({ userId: item.id, ...data })}`);
      //     return notificationService.sendNotification(notificationName, notificationType, { userId: item.id, ...data });
      //   })
      // );
    };

    const safeNotificationEventHandler = async ({ eventName, data }) => {
      logger.info(`safeNotificationEventHandler init ${eventName}`);
      const { organisationId, userId, account, notificationType } = data;
      let { networkId } = data;
      if (!networkId) {
        networkId = account.networkId;
      }
      const organisationAccount = await organisationAccountService.findOrganizationAccount(['id', 'accountName'], {
        accountId: account.id,
        organisationId,
        isActive: true,
      });
      account.name = organisationAccount?.accountName ?? ACCOUNT.NAME;
      data.account = account;
      const notificationName = NOTIFICATION_LIST[eventName];
      const userDetails = await userService.findUserByUserId(userId);
      const networkShortName = config.networks[networkId].shortName;
      const { networkName } = config.networks[networkId];
      const organisationDetails = await organisationService.findOrgById(organisationId);
      data.organisation = organisationDetails?.get({ plain: true });
      data.network = { networkShortName };
      data.network.name = networkName;
      data.user = userDetails;
      return notificationService.sendNotification(notificationName, notificationType, data);
    };

    const safeRequestNotificationEventHandler = async ({ eventName, data }) => {
      logger.info(`safeRequestNotificationEventHandler init ${eventName}`);
      const { organisationId, userId, account, transactionHash, notificationType } = data;
      let { networkId } = data;
      if (!networkId) {
        networkId = account.networkId;
      }
      const organisationAccount = await organisationAccountService.findOrganizationAccount(['id', 'accountName'], {
        accountId: account.id,
        organisationId,
        isActive: true,
      });
      account.name = organisationAccount?.accountName ?? ACCOUNT.NAME;
      data.account = account;
      const notificationName = NOTIFICATION_LIST[eventName];
      const userDetails = await userService.findUserByUserId(userId);
      const networkShortName = config.networks[networkId].shortName;
      const { networkName, exploreUrl } = config.networks[networkId];
      const organisationDetails = await organisationService.findOrgById(organisationId);
      data.organisation = organisationDetails?.get({ plain: true });
      data.network = { networkShortName };
      data.network.name = networkName;
      data.user = userDetails;
      data.exploreUrl = `${exploreUrl}${transactionHash}`;
      return notificationService.sendNotification(notificationName, notificationType, data);
    };

    const ownerManagementEventHandler = async ({ eventName, data }) => {
      logger.info(`ownerManagementEventHandler init ${eventName}`);
      const { organisation, account, user, notificationType } = data;
      let { networkId } = data;
      if (!networkId) {
        networkId = account.networkId;
      }
      const { id: organisationId } = organisation;
      const organisationAccount = await organisationAccountService.findOrganizationAccount(['id', 'accountName'], {
        accountId: account.id,
        organisationId,
        isActive: true,
      });
      account.name = organisationAccount?.accountName ?? ACCOUNT.NAME;
      data.account = account;
      const notificationName = NOTIFICATION_LIST[eventName];
      const userDetails = await userService.findUserByUserId(userId);
      const networkShortName = config.networks[networkId].shortName;
      const { networkName, exploreUrl } = config.networks[networkId];
      const organisationDetails = await organisationService.findOrgById(organisationId);
      data.organisation = organisationDetails?.get({ plain: true });
      data.network = { networkShortName };
      data.network.name = networkName;
      data.user = userDetails;
      data.exploreUrl = `${exploreUrl}${transactionHash}`;
      return notificationService.sendNotification(notificationName, notificationType, data);
    };

    return {
      sendSafeNotification,
      sendAllSafeImportedNotification,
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
          events.NOTIFICATION.TRANSACTION.TRANSACTION_CONFIRMED,
          events.NOTIFICATION.TRANSACTION.TRANSACTION_FAILED,
        ],
        createTransactionConfirmationNotificationEventHandler
      ),
      safeNotificationEventHandler: eventService.subscribeToAppEvent(
        [events.NOTIFICATION.SAFE.IMPORT_SAFE, events.NOTIFICATION.SAFE.CREATE_SAFE],
        safeNotificationEventHandler
      ),
      allSafeImportedNotificationEventHandler: eventService.subscribeToAppEvent(
        [events.NOTIFICATION.SAFE.ALL_SAFE_IMPORTED],
        allSafeImportedNotificationEventHandler
      ),
      safeRequestNotificationEventHandler: eventService.subscribeToAppEvent(
        [events.NOTIFICATION.SAFE.SAFE_CREATION_REQUEST_SUBMISSION],
        safeRequestNotificationEventHandler
      ),
      ownerManagementEventHandler: eventService.subscribeToAppEvent(
        [
          events.NOTIFICATION.TRANSACTION.ADD_OWNER,
          events.NOTIFICATION.TRANSACTION.REMOVE_OWNER,
          events.NOTIFICATION.TRANSACTION.CHANGE_THRESHOLD,
          events.NOTIFICATION.TRANSACTION.REPLACE_OWNER,
        ],
        ownerManagementEventHandler
      ),
    };
  }
);
