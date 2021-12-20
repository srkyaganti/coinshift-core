require('dotenv').config();

//Ethereum
if(!!process.env.ETH_GAS_STATION_API_KEY) {
  throw new Error('ETH_GAS_STATION_API_KEY is missing in environment variables');
}

module.exports = {
  '1': {
    'ethGasStationApiKey': process.env.ETH_GAS_STATION_API_KEY
  },
  '4': {
    'ethGasStationApiKey': process.env.ETH_GAS_STATION_API_KEY
  }
};