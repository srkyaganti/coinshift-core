const { define } = require('src/containerHelper');

module.exports = define(
  'v1MigrationNotificationService',
  ({
    logger,
    eventService,
    organisationService,
    organisationAccountService,
    userService,
    userAccountOrgUtilService,
    notificationService,
    config,
    accountService,
    customHook,
    constants: { events, ACCOUNT, NOTIFICATION_LIST, notifications, hooks },
  }) => {
    const migrationStatusNotificationHook = async ({ eventName, data }) => {
      const { userId, accountId, organisationId } = data;
      const organisationAccount = await organisationAccountService.findOrganizationAccount(['id', 'accountName'], {
        accountId,
        organisationId,
        isActive: true,
      });
      let account = await accountService.findAccountByAccountId(accountId);
      if (!!account) {
        account = account.get({ plain: true });
      }
      const userDetails = await userService.findUserByUserId(userId);
      data.account = { id: accountId, name: organisationAccount?.accountName ?? ACCOUNT.NAME, accountAddress: account?.accountAddress };
      const organisationDetails = await organisationService.findOrgById(organisationId);
      data.organisation = organisationDetails?.get({ plain: true });
      data.organisationId = organisationId;
      const networkShortName = config.networks[account.networkId].shortName;
      data.network = { networkShortName };
      data.userData = userDetails;
      return { eventName, data };
    };

    // eslint-disable-next-line consistent-return
    const migrationStatusNotificationEventHandler = async ({ eventName, data }) => {
      const { accountId, organisationId, userId, notificationType } = data;
      const notificationName = NOTIFICATION_LIST[`V1_MIGRATION_${eventName}`];
      if (notificationType === notifications.NOTIFICATION_TYPES.SLACK) {
        const slackData = { ...data, user: { id: userId }, account: data.account };
        return notificationService.sendNotification(notificationName, notificationType, slackData);
      }
      const userDetails = await userService.findUserByUserId(userId);
      const results = await userAccountOrgUtilService.getUsersByOrgIdAccountId({ accountId, organisationId });
      await Promise.all(
        results.map((item) => {
          delete data.userId;
          data.user = userDetails;
          logger.info(`Notification Data :: ${JSON.stringify({ userId: item.id, ...data })}`);
          return notificationService.sendNotification(notificationName, notificationType, { userId: item.id, ...data });
        })
      );
    };

    const migrationStatusNotification = async (data) => {
      const { migrationStatus } = data;
      await eventService.publishAppEvent(migrationStatus, { ...data, notificationType: notifications.NOTIFICATION_TYPES.PUSH });
    };

    const migrationStatusNotificationSlack = async (data) => {
      const { migrationStatus } = data;
      await eventService.publishAppEvent(migrationStatus, { ...data, notificationType: notifications.NOTIFICATION_TYPES.SLACK });
    };

    return {
      migrationStatusNotificationHook: customHook.register(hooks.NOTIFICATION.DATA_PREPOPULATE_HOOK, migrationStatusNotificationHook),
      migrationStatusNotification,
      migrationStatusNotificationSlack,
      migrationStatusNotificationEventHandler: eventService.subscribeToAppEvent(
        [events.NOTIFICATION.V1_MIGRATION.PENDING, events.NOTIFICATION.V1_MIGRATION.COMPLETED, events.NOTIFICATION.V1_MIGRATION.FAILED],
        customHook.before(hooks.NOTIFICATION.DATA_PREPOPULATE_HOOK, migrationStatusNotificationEventHandler)
      ),
    };
  }
);
