const { define } = require('src/containerHelper');

module.exports = define('gasEstimationService', ({ config }) => {
  const getEstimatedGas = (operations, networkId) => {
    const estimatedGasObject = config.networks[networkId].estimatedGas;
    let finalEstimatedGas;

    operations.forEach((item) => {
      console.log('item', estimatedGasObject, item);
    });
    console.log('finalEstimatedGas', finalEstimatedGas);
  };

  return {
    getEstimatedGas,
  };
});
