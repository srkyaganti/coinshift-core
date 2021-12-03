const Sequelize = require('sequelize');

module.exports = ({ config, modelLoader, logger }) => {
  const sequelize = new Sequelize(config.dbConfig);

  let models = modelLoader.loadSequelizeModels(sequelize, Sequelize);

  const connect = () => {
    sequelize
      .authenticate()
      .then(() => {
        logger.info(`😇 - Mysql Connection created!`);
      })
      .catch((error) => {
        logger.error(`😇 - Error in mysql connection!`, error);
      });
  };

  return {
    ...models,
    sequelize,
    Sequelize,
    connect,
  };
};
