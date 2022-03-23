const { define } = require('src/containerHelper');

module.exports = define('transactionNotificationService', ({ userAccountOrgUtilService, notificationService, logger }) => {
  const sendTransactionNotification = async ({ accountId, organisationId, notificationName, notificationType }) => {
    logger.info('sendTransactionNotificaition init');
    const results = await userAccountOrgUtilService.getUsersByOrgIdAccountId({ accountId, organisationId });
    results.map(async (item) => {
      console.log('item---', item);
      notificationService.sendNotification('registration', 'push', {
        user_id: item.id,
        organisation_id: item.organisation.id,
      });
    });
  };

  return {
    sendTransactionNotification,
  };
});
