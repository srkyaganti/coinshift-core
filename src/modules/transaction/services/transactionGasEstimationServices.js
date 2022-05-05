const { define } = require('src/containerHelper');

module.exports = define('transactionGasEstimationService', ({ config, logger }) => {
  // This if for covering exec transaction cost
  const BASE_GAS = 75_000;
  const getEstimatedGas = ({ operations, networkId, safeAddress }) => {
    logger.info(`operations ::  ${JSON.stringify(operations)}`);
    const estimatedGasObject = config.networks[networkId].estimatedGas;
    const finalEstimatedGas = operations.reduce((initial, { type }) => initial + (estimatedGasObject[type.toUpperCase()] ?? 0), 0);
    const baseGas = estimatedGasObject.BASE_GAS ?? BASE_GAS;
    const finalGas = finalEstimatedGas + baseGas;
    if (!!safeAddress) {
      logger.info(`Final Gas estimation for ${safeAddress} with ${networkId} is ${finalGas}`);
    }
    return finalGas;
  };

  return {
    getEstimatedGas,
  };
});
