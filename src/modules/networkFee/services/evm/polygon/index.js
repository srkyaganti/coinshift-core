// const { define } = require('src/containerHelper');
// const axios = require('axios');
//
// module.exports = define(
//   'polygonEvmNetworkFeeService',
//   ({
//     logger,
//     constants: {
//       URLS: {
//         NETWORK_FEE: { POLYGON_URL },
//       },
//     },
//   }) => {
//     const getNetworkFee = async () => {
//       try {
//         const response = await axios({ method: 'get', url: POLYGON_URL, headers: {} });
//         if (response.status === 200) {
//           return { standard: response.data.standard * 10e7, fast: response.data.fast * 10e7, rapid: response.data.fastest * 10e7 };
//         }
//         throw new Error(`Error in fetching the gas prices for polygon with status code: ${response.status}`);
//       } catch (error) {
//         logger.error(`Error while calling gas price api`, error);
//         throw new Error(error);
//       }
//     };
//
//     return {
//       getNetworkFee,
//     };
//   }
// );

const { define } = require('src/containerHelper');

module.exports = define('polygonEvmNetworkFeeService', ({ defaultEvmNetworkFeeService }) => {
  const getNetworkFee = async () => defaultEvmNetworkFeeService.getNetworkFee(137);

  return {
    getNetworkFee,
  };
});
