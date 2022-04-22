const { define } = require('src/containerHelper');

module.exports = define('notificationLogService', ({ notificationLogsRepository, logger }) => {
  const createNotificationLog = (notificationLog) => {
    const result = notificationLogsRepository.createNotificationLog(notificationLog);
    return result;
  };
  const getNotificationLogsByUserId = async (userId) => {
    const result = await notificationLogsRepository.getNotificationLogsByUserId({ userId });
    return result;
  };

  const updateNotificationLogById = async (data, notificationTrackingId) => {
    if (!notificationTrackingId) {
      logger.error(`Notification Log Id not provided`);
    }
    const result = await notificationLogsRepository.updateNotificationLogById(data, notificationTrackingId);
    return result;
  };

  const createOrUpdateNotificationLog = async (data, notificationTrackingId, notificationLogContext) => {
    if (!notificationTrackingId) {
      if (notificationLogContext.organisationId && notificationLogContext.receiverId) {
        notificationLogsRepository.createNotificationLog(data);
      }
    }
    await notificationLogsRepository.updateNotificationLogById(data, notificationTrackingId);
  };

  const getNotificationLogsUserIdOrgId = async ({ loggedInUserId: userId, organisationId, notificationType, renderType }) => {
    const result = await notificationLogsRepository.getNotificationLogsUserIdOrgId(userId, organisationId, notificationType, renderType);
    return result;
  };

  return {
    createNotificationLog,
    getNotificationLogsByUserId,
    updateNotificationLogById,
    createOrUpdateNotificationLog,
    getNotificationLogsUserIdOrgId,
  };
});
