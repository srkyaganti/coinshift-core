/* eslint-disable */
module.exports = ({ fs }) => {
  const _loadModels = (databaseProvider, instance, library) => {
    const models = {};
    const rootPath = `/../../modules/`;
    const rootPathFs = fs.join([__dirname, rootPath]);
    const modules = fs.readDirSync(rootPathFs);
    for (const module of modules) {
      const modelPath = fs.join([
        rootPathFs,
        module,
        `models/${databaseProvider}/`,
      ]);
      if (fs.exist(modelPath)) {
        const files = fs.readDirSync(modelPath);
        for (const file of files) {
          if (file.indexOf('.') !== 0) {
            const seqFile = file.split('.')[0];
            const model = require(fs.join([modelPath, seqFile]))(
              instance,
              library
            );
            const modelName = model.name;
            models[modelName] = model;
          }
        }
      }
    }
    return models;
  };

  const loadSequelizeModels = (sequelize, DataTypes) => {
    const models = _loadModels('mysql', sequelize, DataTypes);
    Object.keys(models).forEach((key) => {
      if ('associate' in models[key]) {
        models[key].associate(models);
      }
    });
    return models;
  };

  return {
    loadSequelizeModels,
  };
};
