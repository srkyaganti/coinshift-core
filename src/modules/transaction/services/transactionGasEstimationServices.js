const { define } = require('src/containerHelper');

module.exports = define('transactionGasEstimationService', ({ config }) => {
  // This if for covering exec transaction cost
  const BASE_GAS = 1_000_000;
  const getEstimatedGas = ({ operations, networkId }) => {
    const estimatedGasObject = config.networks[networkId].estimatedGas;
    const finalEstimatedGas = operations.reduce((initial, { type }) => initial + (estimatedGasObject[type.toUpperCase()] ?? 0), 0);
    const baseGas = estimatedGasObject.baseGas ? estimatedGasObject.baseGas : BASE_GAS
    return finalEstimatedGas +  baseGas;
  };

  return {
    getEstimatedGas,
  };
});
