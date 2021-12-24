const { resolve } = require('path');

module.exports = (moduleName, controllerUri) => {
  const controllerPath = resolve(
    'src/modules/' + moduleName + '/controllers/' + controllerUri
  );
  const Controller = require(controllerPath);
  return Controller();
};
