/* eslint-disable global-require */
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
  // all new network mapping with network id should be defined here
  isCronEnabled: process.env.IS_CRON_ENABLED,
  runJobsOnBootUp: process.env.RUN_JOBS_ON_BOOTUP,
  secretKey: process.env.SECRET_KEY,

  // token definitions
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
  gnosisSafeTokenAbi: require('resources/abis/gnosis/gnosis-safe-token.json'),

  // all network related config should be defined here
  networks: {
    mainnet: {
      networkId: 1,
      networkRpcUrl: `https://mainnet.infura.io/v3/${process.env.INFURA_API_KEY}`,
      ethGasStationApiKey: process.env.ETH_GAS_STATION_API_KEY,
    },
    testnet: {
      networkId: 4,
      networkRpcUrl: `https://rinkeby.infura.io/v3/${process.env.INFURA_API_KEY}`,
      ethGasStationApiKey: process.env.ETH_GAS_STATION_API_KEY,
    },
    polygon: {
      networkId: 137,
      networkRpcUrl: `https://polygon-mainnet.infura.io/v3/${process.env.INFURA_API_KEY}`,
    },
  },
};
