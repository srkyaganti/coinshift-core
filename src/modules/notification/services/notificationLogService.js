const { define } = require('src/containerHelper');

module.exports = define('notificationLogsService', ({ notificationLogsRepository, logger }) => {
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
        const result = notificationLogsRepository.createNotificationLog(data);
      }
    }
    const result = await notificationLogsRepository.updateNotificationLogById(data, notificationTrackingId);
    return result;
  };

  const getNotificationLogsUserIdOrgId = async (userId, organisationId) => {
    const result = await notificationLogsRepository.getNotificationLogsUserIdOrgId(userId, organisationId);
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
