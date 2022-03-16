const { define } = require('src/containerHelper');

module.exports = define('notificationConfigService', ({ notificationConfigRepository }) => {
  const createNotificationConfig = (notificationConfig) => notificationConfigRepository.createNotificationConfig(notificationConfig);

  const getNotificationConfigForName = (notificationName, notificationType) => {};

  const getNotificationConfigByNameAndType = async (notificationName, notificationType) => {
    let result = await notificationConfigRepository.getNotificationConfigForName(notificationName, notificationType);
    return result;
  };

  const getNotificationConfigForNameType = async (notificationName, notificationType, version) => {
    return notificationConfigRepository.getNotificationConfigForNameType(notificationName, notificationType, version);
  };

  const getAll = () => {
    return notificationConfigRepository.getAllNotificationConfigs();
  };

  const updateNotificationConfig = async (req) => {
    return notificationConfigRepository.updateNotificationConfig(req.body);
  };

  const deleteNotificationConfig = async (id) => {
    if (id) {
      let existingConfig = await notificationConfigRepository.getNotificationConfigById(id);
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
