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
    constants: { events, NOTIFICATION_LIST, ACCOUNT, TRANSACTION, notifications },
    notificationService,
    logger,
    organisationAccountService,
    streamPayoutUtilService,
    transactionUtilService,
    transactionService,
  }) => {
    const _getFlowTypeAndStreamCount = (operations) => {
      const flowType = operations?.[0]?.details?.flowType?.toUpperCase();
      const streamCount = operations.length;
      return { flowType, streamCount };
    };
    // eslint-disable-next-line consistent-return
    const createTransactionNotificationEventHandler = async ({ eventName, data }) => {
      const { organisation, account, user, notificationType, transaction } = data;
      const { transactionType } = transaction;
      // get flowtype from transaction id and create eventName and send notification n token times dynamically
      logger.info(`sendTransactionNotificaition init ${JSON.stringify(eventName)} ${JSON.stringify(data)}`);
      let notificationName = NOTIFICATION_LIST[eventName];
      if (
        [
          TRANSACTION.TRANSACTION_TYPES.ADD_OWNER,
          TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER,
          TRANSACTION.TRANSACTION_TYPES.CHANGE_THRESHOLD,
          TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER,
          TRANSACTION.TRANSACTION_TYPES.WALLET_CONNECT,
          TRANSACTION.TRANSACTION_TYPES.COINSHIFT_APPS,
        ].includes(eventName)
      ) {
        notificationName = eventName;
      }

      let result;
      if (TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT === transactionType) {
        const operations = await transactionOperationService.findTransferOperationsByTransactionId({ transactionId: transaction.id });
        result = _getFlowTypeAndStreamCount(operations);
        const { flowType } = result;
        if (flowType && eventName === events.NOTIFICATION.TRANSACTION.CREATE_PROPOSAL) {
          notificationName = `${TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT}_${flowType.toUpperCase()}_PROPOSAL`;
        } else {
          notificationName = `${eventName}_${flowType}`;
        }
      }
      if (notificationType === notifications.NOTIFICATION_TYPES.SLACK) {
        return notificationService.sendNotification(notificationName, notificationType, { ...data });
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
      data.network = { networkShortName };
      data.streamCount = result?.streamCount;
      const results = await userAccountOrgUtilService.getUsersByOrgIdAccountId({ accountId: account.id, organisationId: organisation.id });
      await Promise.all(
        results.map((item) => {
          data.user = userDetails;
          logger.info(`Notification Data :: ${JSON.stringify({ userId: item.id, ...data })}`);
          return notificationService.sendNotification(notificationName, notificationType, { userId: item.id, ...data });
        })
      );
    };

    // eslint-disable-next-line consistent-return
    const createTransactionConfirmationNotificationEventHandler = async ({ eventName, data }) => {
      const { organisation, account, user, notificationType, transaction } = data;
      // get flowtype from transaction id and create eventName and send notification n token times dynamically
      logger.info(`sendTransactionNotificaition init ${JSON.stringify(eventName)} ${JSON.stringify(data)}`);
      let notificationName = NOTIFICATION_LIST[eventName];
      // get transaction operation fiatBalance
      const transactionMap = new Map();
      transactionMap.set(transaction.id, 0);
      await transactionOperationService.getOperationsByTransactionIds([transaction.id], transactionMap);
      const fiatBalance = transactionMap.get(transaction.id);
      let message;
      if (notificationType === notifications.NOTIFICATION_TYPES.SLACK) {
        if (data.transaction) {
          data.transaction.fiatBalance = fiatBalance;
        }
        return notificationService.sendNotification(notificationName, notificationType, { ...data });
      }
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
      const currentTransaction = await transactionService.findTransactionById(['id', 'metadata'], transaction.id);
      if ([TRANSACTION.TRANSACTION_TYPES.WALLET_CONNECT, TRANSACTION.TRANSACTION_TYPES.COINSHIFT_APPS].includes(transaction.transactionType)) {
        message = transactionUtilService.getNotificationMessage({
          executionStatus: TRANSACTION.EXECUTION_STATUS.CREATED,
          userId: user.id,
          transactionType: transaction.transactionType,
          action: eventName,
          transactionDetails: currentTransaction || undefined,
        });
      }
      let result;
      if (TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT === transaction.transactionType) {
        const operations = await transactionOperationService.findTransferOperationsByTransactionId({ transactionId: transaction.id });
        result = _getFlowTypeAndStreamCount(operations);
        const { flowType } = result;
        flowType && (notificationName = `${transaction.transactionType}_${flowType}_${NOTIFICATION_LIST[eventName]}`);
      }
      const organisationAccount = await organisationAccountService.findOrganizationAccount(['id', 'accountName'], {
        accountId: account.id,
        organisationId: organisation.id,
        isActive: true,
      });
      account.name = organisationAccount?.accountName ?? ACCOUNT.NAME;
      data.account = account;
      const organisationDetails = await organisationService.findOrgById(organisation.id);
      const userId = user?.id;
      if (!userId) {
        return;
      }
      const userDetails = await userService.findUserByUserId(user.id);
      const networkShortName = config.networks[account.networkId].shortName;
      data.organisation = organisationDetails?.get({ plain: true });
      data.organisationId = organisation.id;
      data.network = { networkShortName };
      data.streamCount = result?.streamCount;
      data.transaction.fiatBalance = transactionMap.get(transaction.id);
      data.message = message;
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

    const topUpNotificationEventHandler = async ({ data }) => {
      const {
        notificationType,
        accountAddress,
        underlyingToken: { address: tokenAddress },
      } = data;
      const notificationName = NOTIFICATION_LIST.STREAM_PAYOUT_AUTO_TOP_UP;
      // const organisationDetails = await organisationService.findOrgById(organisation.id);
      try {
        const { users, organisationId } = await streamPayoutUtilService.getActiveStreamUsersByAccountAddress(accountAddress, tokenAddress);
        users.map((item) => {
          logger.info(`Notification Data :: ${JSON.stringify({ userId: item.id, organisationId, ...data })}`);
          return notificationService.sendNotification(notificationName, notificationType, { userId: item.id, organisationId, ...data });
        });
        // eslint-disable-next-line no-empty
      } catch (error) {}
    };

    const sendAllSafeImportedNotification = async (data) => {
      await eventService.publishAppEvent(events.NOTIFICATION.SAFE.ALL_SAFE_IMPORTED, data);
    };
    const allSafeImportedNotificationEventHandler = async ({ eventName, data }) => {
      logger.info(`allSafeImportedNotificationEventHandler init ${eventName} ${JSON.stringify(data)}`);
      const { organisationId, userId, accountIds, notificationType } = data;
      const notificationName = NOTIFICATION_LIST[eventName];
      if (notificationType === notifications.NOTIFICATION_TYPES.SLACK) {
        return notificationService.sendNotification(notificationName, notificationType, { ...data });
      }
      const userDetails = await userService.findUserByUserId(userId);
      const organisationDetails = await organisationService.findOrgById(organisationId);
      data.organisation = organisationDetails?.get({ plain: true });
      data.numberOfAccounts = accountIds.length;
      data.user = userDetails;
      return notificationService.sendNotification(notificationName, notificationType, { userId: data.userId, ...data });
    };

    const safeNotificationEventHandler = async ({ eventName, data }) => {
      const { organisationId, userId, account, notificationType } = data;
      logger.info(`safeNotificationEventHandler init ${eventName} -- ${notificationType}`);
      const notificationName = NOTIFICATION_LIST[eventName];
      let { networkId } = data;
      if (!networkId) {
        networkId = account.networkId;
      }
      if (notificationType === notifications.NOTIFICATION_TYPES.SLACK) {
        return notificationService.sendNotification(notificationName, notificationType, { ...data });
      }
      const organisationAccount = await organisationAccountService.findOrganizationAccount(['id', 'accountName'], {
        accountId: account.id,
        organisationId,
        isActive: true,
      });
      account.name = organisationAccount?.accountName ?? ACCOUNT.NAME;
      data.account = account;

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

    return {
      sendSafeNotification,
      sendAllSafeImportedNotification,
      createTransactionNotificationEventHandler: eventService.subscribeToAppEvent(
        [
          events.NOTIFICATION.TRANSACTION.ADD_OWNER,
          events.NOTIFICATION.TRANSACTION.CHANGE_THRESHOLD,
          events.NOTIFICATION.TRANSACTION.CREATE_PROPOSAL,
          events.NOTIFICATION.TRANSACTION.CREATE_TRANSACTION,
          events.NOTIFICATION.TRANSACTION.REMOVE_OWNER,
          events.NOTIFICATION.TRANSACTION.REPLACE_OWNER,
          events.NOTIFICATION.TRANSACTION.STREAM_PAYOUT,
          events.NOTIFICATION.TRANSACTION.WALLET_CONNECT,
          events.NOTIFICATION.TRANSACTION.COINSHIFT_APPS,
        ],
        createTransactionNotificationEventHandler
      ),
      createTransactionConfirmationNotificationEventHandler: eventService.subscribeToAppEvent(
        [
          events.NOTIFICATION.TRANSACTION.APPROVE_EXECUTE,
          events.NOTIFICATION.TRANSACTION.APPROVE,
          events.NOTIFICATION.TRANSACTION.PROPOSAL_APPROVE,
          events.NOTIFICATION.TRANSACTION.PROPOSAL_DISCARD,
          events.NOTIFICATION.TRANSACTION.REJECT_EXECUTE,
          events.NOTIFICATION.TRANSACTION.REJECT,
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
      topUpNotificationEventHandler: eventService.subscribeToAppEvent([events.NOTIFICATION.TOP_UP.GELATO_TOP_UP], topUpNotificationEventHandler),
    };
  }
);
