module.exports = (moduleName, controllerUri) => {
  const Controller = require(`src/modules/${moduleName}/controllers/${controllerUri}`);
  return Controller();
};
