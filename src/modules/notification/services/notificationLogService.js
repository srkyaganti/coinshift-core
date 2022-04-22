const { define } = require('src/containerHelper');

module.exports = define('notificationLogService', ({ notificationLogRepository, logger }) => {
  const createNotificationLog = (notificationLog) => {
    const result = notificationLogRepository.createNotificationLog(notificationLog);
    return result;
  };
  const getNotificationLogsByUserId = async (userId) => {
    const result = await notificationLogRepository.getNotificationLogsByUserId({ userId });
    return result;
  };

  const updateNotificationLogById = async (data, notificationTrackingId) => {
    if (!notificationTrackingId) {
      logger.error(`Notification Log Id not provided`);
    }
    const result = await notificationLogRepository.updateNotificationLogById(data, notificationTrackingId);
    return result;
  };

  const markAllNotificationsAsReadByUserIdOrgId = async (loggedInUserId, organisationId) =>
    notificationLogRepository.updateToRead(loggedInUserId, organisationId);

  const createOrUpdateNotificationLog = async (data, notificationTrackingId, notificationLogContext) => {
    if (!notificationTrackingId) {
      if (notificationLogContext.organisationId && notificationLogContext.receiverId) {
        notificationLogRepository.createNotificationLog(data);
      }
    }
    await notificationLogRepository.updateNotificationLogById(data, notificationTrackingId);
  };

  const getNotificationLogsUserIdOrgId = async ({ loggedInUserId: userId, organisationId, notificationType, renderType }) => {
    const result = await notificationLogRepository.getNotificationLogsUserIdOrgId(userId, organisationId, notificationType, renderType);
    return result;
  };

  return {
    createNotificationLog,
    getNotificationLogsByUserId,
    updateNotificationLogById,
    createOrUpdateNotificationLog,
    getNotificationLogsUserIdOrgId,
    markAllNotificationsAsReadByUserIdOrgId,
  };
});
