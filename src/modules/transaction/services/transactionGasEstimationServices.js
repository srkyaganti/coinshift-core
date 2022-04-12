const { define } = require('src/containerHelper');

module.exports = define('transactionGasEstimationService', ({ config }) => {
  const getEstimatedGas = (operations, networkId) => {
    const estimatedGasObject = config.networks[networkId].estimatedGas;
    let finalEstimatedGas = 0;
    operations.forEach((item) => {
      finalEstimatedGas += estimatedGasObject[item.type.toUpperCase()] ?? 0;
    });
    return finalEstimatedGas;
  };

  return {
    getEstimatedGas,
  };
});
