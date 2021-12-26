/* eslint-disable no-unused-expressions */
const dotenv = require('dotenv');

dotenv.config().parsed;

module.exports = {
  port: process.env.NODE_PORT,
  logging: {
    maxsize: 100 * 1024,
    maxFiles: 2,
    colorize: false,
  },
  isCronEnabled: process.env.IS_CRON_ENABLED,
  secretKey: process.env.SECRET_KEY,
  networkTokens: {
    coinGecko: {
      networkNameToIdMapping: {
        ethereum: 1,
        'polygon-pos': 137,
        'binance-smart-chain': 56,
        avalanche: 43114,
        'arbitrum-one': 42161,
        xdai: 100,
        'optimistic-ethereum': 10,
      },
    },
  },
  // all network related config should be defined here
  networks: {
    1: {
      networkName: 'mainnet',
      networkRpcUrl: `https://mainnet.infura.io/v3/${process.env.INFURA_API_KEY}`,
      ethGasStationApiKey: process.env.ETH_GAS_STATION_API_KEY,
    },
    4: {
      networkName: 'testnet',
      networkRpcUrl: `https://rinkeby.infura.io/v3/${process.env.INFURA_API_KEY}`,
      ethGasStationApiKey: process.env.ETH_GAS_STATION_API_KEY,
    },
    137: {
      networkName: 'polygon',
      networkRpcUrl: `https://polygon-mainnet.infura.io/v3/${process.env.INFURA_API_KEY}`,
    },
  },
};
