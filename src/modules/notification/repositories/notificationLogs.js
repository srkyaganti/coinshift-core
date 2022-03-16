const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define('notificationLogsRepository', ({ sequelize }) => {
  const notificationLogsModel = sequelize.notification_logs;

  const createNotificationLog = (notificationLog) => notificationLogsModel.create(notificationLog, true);

  const getNotificationLogsByUserId = (userId) => {
    return notificationLogsModel.findAll({ where: { userId, status: 1 } });
  };

  const updateNotificationLogById = (data, notificationId) => notificationLogsModel.update(data, { where: { id: notificationId } });

  const getNotificationLogsUserIdOrgId = async (userId, organisationId) => {
    const result = notificationLogsModel.findAll({
      where: { organisationId, recieverId: userId, status: { [Op.notIn]: ['SKIPPED'] } },
    });
    return result;
  };

  return {
    createNotificationLog,
    getNotificationLogsByUserId,
    updateNotificationLogById,
    getNotificationLogsUserIdOrgId,
  };
});
