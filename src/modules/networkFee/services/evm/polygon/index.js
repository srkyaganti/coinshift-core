const { define } = require('src/containerHelper');

module.exports = define('polygonEvmNetworkFeeService', () => {
  const getNetworkFee = async () => {
    const axios = require('axios').default;

    try {
      const response = await axios.get(
        `https://gasstation-mainnet.matic.network/`
      );
      if (response.status === 200) {
        return {
          standard: response.data.standard * 10e7,
          fast: response.data.fast * 10e7,
          rapid: response.data.fastest * 10e7,
        };
      } else {
        throw new Error(
          `Error in fetching the gas prices for polygon with status code: ${response.status}`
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
