// const { define } = require('src/containerHelper');
// const axios = require('axios').default;
//
// axios.defaults.timeout = 10000;
//
// module.exports = define('ethereumEvmNetworkFeeService', ({ config }) => {
//   const getNetworkFee = async () => {
//     try {
//       const rpcUrl = `https://data-api.defipulse.com/api/v1/egs/api/ethgasAPI.json?api-key=${config.networks[1].ethGasStationApiKey}`;
//
//       const response = await axios.get(rpcUrl);
//       if (response.status === 200) {
//         return {
//           standard: response.data.average * 10e7,
//           fast: response.data.fast * 10e7,
//           rapid: response.data.fastest * 10e7,
//         };
//       }
//       throw new Error(`Error in fetching the gas prices for ethereum with status code: ${response.status}`);
//     } catch (error) {
//       throw new Error(error);
//     }
//   };
//
//   return {
//     getNetworkFee,
//   };
// });

const { define } = require('src/containerHelper');

module.exports = define('ethereumEvmNetworkFeeService', ({ defaultEvmNetworkFeeService }) => {
  const getNetworkFee = async () => defaultEvmNetworkFeeService.getNetworkFee(1);

  return {
    getNetworkFee,
  };
});
