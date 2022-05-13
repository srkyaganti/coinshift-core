/* eslint-disable */
const { Sequelize, DataTypes } = require('sequelize');
const cls = require('cls-hooked');

const namespace = cls.createNamespace('transaction-namespace');
Sequelize.useCLS(namespace);

module.exports = ({ config, modelLoader, logger }) => {
  const sequelize = new Sequelize(config.dbConfig.database, config.dbConfig.username, config.dbConfig.password, {
    ...config.dbConfig,
    logging: (msg, executionTime) => {
      if (msg.length < 5000) {
        logger.info(`${msg} ExecutionTime: ${executionTime} ms`);
      }
    },
  });
  const models = modelLoader.loadSequelizeModels(sequelize, DataTypes);
  const authenticate = () => {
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
    authenticate,
  };
};
