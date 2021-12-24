const { define } = require('src/containerHelper');

module.exports = define('ethereumEvmNetworkFeeService', () => {
  const getNetworkFee = async () => {
    const axios = require('axios').default;

    try {
      let rpcUrl = `https://data-api.defipulse.com/api/v1/egs/api/ethgasAPI.json?api-key=${process.env.ethGasStationApiKey}`;

      const response = await axios.get(rpcUrl);

      if (response.status === 200) {
        return {
          standard: response.data.average * 10e7,
          fast: response.data.fast * 10e7,
          rapid: response.data.fastest * 10e7,
        };
      } else {
        throw new Error(
          `Error in fetching the gas prices for ethereum with status code: ${response.status}`
        );
      }
    } catch (error) {
      throw new Error(error);
    }
  };

  return {
    getNetworkFee,
  };
});
