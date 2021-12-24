module.exports = ({ fs, logger }) => {
  const loadSequelizeModels = (sequelize, DataTypes) => {
    let models = _loadModels('mysql', sequelize, DataTypes);
    Object.keys(models).forEach((key) => {
      if ('associate' in models[key]) {
        models[key].associate(models);
      }
    });
    return models;
  };

  const _loadModels = (databaseProvider, instance, library) => {
    let models = {};
    let rootPath = `/../../modules/`;
    let rootPathFs = fs.join([__dirname, rootPath]);
    let modules = fs.readDirSync(rootPathFs);
    for (let module of modules) {
      let modelPath = fs.join([
        rootPathFs,
        module,
        `models/${databaseProvider}/`,
      ]);
      if (fs.exist(modelPath)) {
        let files = fs.readDirSync(modelPath);
        for (let file of files) {
          if (file.indexOf('.') !== 0) {
            let seqFile = file.split('.')[0];
            let model = require(fs.join([modelPath, seqFile]))(
              instance,
              library
            );
            let modelName = model.name;
            models[modelName] = model;
          }
        }
      }
    }
    return models;
  };

  return {
    loadSequelizeModels,
  };
};
