const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define(
  'notificationLogRepository',
  ({
    sequelize,
    constants: {
      notifications: { NOTIFICATION_STATUS },
    },
  }) => {
    const notificationLogsModel = sequelize.notification_logs;

    const createNotificationLog = (notificationLog) => notificationLogsModel.create(notificationLog, true);

    const getNotificationLogsByUserId = (userId) => notificationLogsModel.findAll({ where: { userId, status: 1 } });

    const updateToRead = (userId, organisationId) =>
      notificationLogsModel.update(
        { status: NOTIFICATION_STATUS.READ },
        { where: { recieverId: userId, organisationId, status: [NOTIFICATION_STATUS.SENT, NOTIFICATION_STATUS.PENDING] } }
      );

    const updateNotificationLogById = (data, notificationId) => notificationLogsModel.update(data, { where: { id: notificationId } });

    const getNotificationLogsUserIdOrgId = async (userId, organisationId, notificationType, renderType) => {
      const whereClause = { organisationId, recieverId: userId, status: { [Op.notIn]: ['SKIPPED'] } };
      if (renderType) {
        whereClause.renderType = renderType;
      }
      const result = notificationLogsModel.findAll({
        where: whereClause,
        order: [['createdAt', 'desc']],
      });
      return result;
    };

    return {
      createNotificationLog,
      getNotificationLogsByUserId,
      updateNotificationLogById,
      getNotificationLogsUserIdOrgId,
      updateToRead,
    };
  }
);
