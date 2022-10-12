/* eslint-disable */
module.exports = ({ fs, cls, container }) => {
  const _loadModels = (rootPath, databaseProvider, instance, library, container) => {
    const models = {};
    const rootPathFs = fs.join([__dirname, rootPath]);
    const modules = fs.readDirSync(rootPathFs);
    for (const module of modules) {
      const modelPath = fs.join([rootPathFs, module, `models/${databaseProvider}/`]);
      if (fs.exist(modelPath)) {
        const files = fs.readDirSync(modelPath);
        for (const file of files) {
          if (file.indexOf('.') !== 0) {
            const seqFile = file.split('.')[0];

            const model = require(fs.join([modelPath, seqFile]))(instance, library, container);
            const modelName = model.name;
            models[modelName] = model;
          }
        }
      }
    }
    return models;
  };

  const loadSequelizeModels = (sequelize, DataTypes) => {
    const rootPath = `/../../modules/`;
    const models = _loadModels(rootPath, 'mysql', sequelize, DataTypes, container);
    Object.keys(models).forEach((modelName) => {
      models[modelName].addHook('beforeCreate', (schema, options) => {
        const loggedInUserContext = cls.getUserContext();
        const loggedInUserId = loggedInUserContext?.id;
        if (loggedInUserId) {
          options.fields.includes('createdBy') && !schema.dataValues.hasOwnProperty('createdBy') && (schema.dataValues.createdBy = loggedInUserId);
          options.fields.includes('updatedBy') && !schema.dataValues.hasOwnProperty('updatedBy') && (schema.dataValues.updatedBy = loggedInUserId);
        }
      });
      models[modelName].addHook('beforeBulkCreate', (schema, options) => {
        const loggedInUserContext = cls.getUserContext();
        const loggedInUserId = loggedInUserContext?.id;
        if (loggedInUserId) {
          if (options?.fields?.includes('updatedBy')) {
            for (const s of schema) {
              !s._previousDataValues.createdBy && (s.dataValues.createdBy = loggedInUserId);
              !s.updatedBy && (s.dataValues.updatedBy = loggedInUserId);
            }
          }
        }
      });
      models[modelName].addHook('beforeBulkUpdate', (schema, options) => {
        const loggedInUserContext = cls.getUserContext();
        const loggedInUserId = loggedInUserContext?.id;
        if (loggedInUserId) {
          if (options?.fields?.includes('updatedBy')) {
            options.fields.push('updatedBy');
            for (const s of schema) {
              !s._previousDataValues.createdBy && (s.dataValues.createdBy = loggedInUserId);
              !s.updatedBy && (s.dataValues.updatedBy = loggedInUserId);
            }
          }
        }
      });
      models[modelName].addHook('beforeFind', (schema, options) => {
        if (!schema.include) {
          const pageObj = cls.getPagination();
          if (
            !(typeof pageObj?.limit === 'undefined' || typeof pageObj?.limit === null || pageObj?.offset === 'undefined' || pageObj?.offset === null)
          ) {
            schema.limit = Number(pageObj.limit);
            schema.offset = Number(pageObj.offset);
          }
        }
      });
      if ('associate' in models[modelName]) {
        models[modelName].associate(models);
      }
    });
    return models;
  };

  const loadDynamoModels = (dynamo, dataTypes) => {
    const rootPath = `/../../modules/`;
    const models = _loadModels(rootPath, 'dynamo', dynamo, dataTypes);
    return models;
  };

  return {
    loadSequelizeModels,
    loadDynamoModels,
  };
};
