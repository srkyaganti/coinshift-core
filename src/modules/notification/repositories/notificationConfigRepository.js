const { define } = require('src/containerHelper');

module.exports = define('notificationConfigRepository', ({ sequelize }) => {
  const notificationConfigModel = sequelize.notification_config;

  const createNotificationConfig = (notificationConfig) => notificationConfigModel.create(notificationConfig, true);

  const updateNotificationConfig = (notificationConfig) => notificationConfigModel.update(notificationConfig, { id: notificationConfig.id }, true);

  const getNotificationConfigForNameType = (notificationName, notificationType) =>
    notificationConfigModel.findAll({ where: { name: notificationName, notificationType, recordStatus: 1 } });

  return {
    createNotificationConfig,
    updateNotificationConfig,
    getNotificationConfigForNameType,
  };
});
