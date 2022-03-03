const { define } = require('src/containerHelper');

module.exports = define(
  'polygonEvmNetworkFeeService',
  ({
    httpClient,
    constants: {
      URLS: { NETWORK_FEE: POLYGON_URL },
    },
  }) => {
    const getNetworkFee = async () => {
      try {
        const response = await httpClient.get({ url: POLYGON_URL, headers: { accept: 'application/json' }, options: { timeout: 5000 } });
        if (response.status === 200) {
          return { standard: response.data.standard * 10e7, fast: response.data.fast * 10e7, rapid: response.data.fastest * 10e7 };
        }
        throw new Error(`Error in fetching the gas prices for polygon with status code: ${response.status}`);
      } catch (error) {
        throw new Error(error);
      }
    };

    return {
      getNetworkFee,
    };
  }
);
