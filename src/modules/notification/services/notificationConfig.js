const { define } = require('src/containerHelper');

module.exports = define('notificationConfigService', ({ notificationConfigRepository }) => {
  const createNotificationConfig = (notificationConfig) => notificationConfigRepository.createNotificationConfig(notificationConfig);

  const getNotificationConfigForName = (notificationName, notificationType) => {};

  const getNotificationConfigByNameAndType = async (notificationName, notificationType) => {
    const result = await notificationConfigRepository.getNotificationConfigForName(notificationName, notificationType);
    return result;
  };

  const getNotificationConfigForNameType = async (notificationName, notificationType, version) =>
    notificationConfigRepository.getNotificationConfigForNameType(notificationName, notificationType, version);

  const getAll = () => notificationConfigRepository.getAllNotificationConfigs();

  const updateNotificationConfig = async (req) => notificationConfigRepository.updateNotificationConfig(req.body);

  const deleteNotificationConfig = async (id) => {
    if (id) {
      const existingConfig = await notificationConfigRepository.getNotificationConfigById(id);
      await existingConfig.save();
    }
  };

  const searchNotification = async (searchParams) => {};

  return {
    createNotificationConfig,
    getNotificationConfigForName,
    getNotificationConfigByNameAndType,
    updateNotificationConfig,
    deleteNotificationConfig,
    getAll,
    searchNotification,
    getNotificationConfigForNameType,
  };
});
