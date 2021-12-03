module.exports = ({ fs, logger }) => {
  const loadSequelizeModels = (sequelize, Sequelize) => {
    let models = _loadModels("mysql", sequelize, Sequelize);
    Object.keys(models).forEach((key) => {
      if ("associate" in models[key]) {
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
      rootPathFs = fs.join([rootPathFs, module, `models/${databaseProvider}/`]);
      if (fs.exist(rootPathFs)) {
        let files = fs.readDirSync(rootPathFs);
        for (let file of files) {
          if (file.indexOf(".") !== 0) {
            let seqFile = file.split(".")[0];
            let model = instance["import"](fs.join([rootPathFs, seqFile]));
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
