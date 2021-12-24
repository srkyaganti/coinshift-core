/* eslint-disable */
module.exports = (moduleName, controllerUri) => {
  const controllerPath = `src/modules/${moduleName}/controllers/${controllerUri}`;
  const Controller = require(controllerPath);
  return Controller();
};
