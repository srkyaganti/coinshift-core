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
  isCronEnabled: process.env.IS_CRON_ENABLED,
  runJobsOnBootUp: process.env.RUN_JOBS_ON_BOOTUP,
  secretKey: process.env.SECRET_KEY,
  awsRegion: process.env.AWS_REGION,
  isEventServiceEnabled: process.env.IS_EVENT_SERVICE_ENABLED,
  aws: {
    sqs: {
      appEventSqsName: process.env.APP_EVENT_SQS_NAME,
    },
  },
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
    1: {
      networkName: 'mainnet',
      networkRpcUrl: `https://mainnet.infura.io/v3/${process.env.INFURA_API_KEY}`,
      ethGasStationApiKey: process.env.ETH_GAS_STATION_API_KEY,
      multiCallContract: '0x5Eb3fa2DFECdDe21C950813C665E9364fa609bD2',
    },
    4: {
      networkName: 'testnet',
      networkRpcUrl: `https://rinkeby.infura.io/v3/${process.env.INFURA_API_KEY}`,
      ethGasStationApiKey: process.env.ETH_GAS_STATION_API_KEY,
      multiCallContract: '0x809e4Ec7503a1Cc3A9A46D03702544B180501c80',
    },
    137: {
      networkName: 'polygon',
      networkRpcUrl: `https://polygon-mainnet.infura.io/v3/${process.env.INFURA_API_KEY}`,
      multiCallContract: '0x504293610af571675991fb38e77c23103b9a4984',
    },
  },
};
