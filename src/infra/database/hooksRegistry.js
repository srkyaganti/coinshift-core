const { define } = require('../../containerHelper');

module.exports = define('databaseHooksRegistryService', ({ sequelize, databaseHooksConfig, eventService }) => {
  const _registerHooks = ({ modelName }) => {
    if (!databaseHooksConfig[modelName]) {
      return;
    }

    Object.entries(databaseHooksConfig[modelName]).forEach(([hook, hookConfig]) => {
      if (!hookConfig.enabled) {
        return;
      }
      const eventName = `${modelName}-${hook}`;
      eventService.subscribeToAppEvent(eventName, hookConfig.callbacks);
    });
  };

  const registerAndAddHooks = () => {
    const { models } = sequelize.sequelize;
    Object.keys(models).forEach((modelName) => {
      _registerHooks({ modelName });
    });
    return models;
  };

  return {
    registerAndAddHooks,
  };
});
