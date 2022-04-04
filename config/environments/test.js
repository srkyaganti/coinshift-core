/* eslint-disable global-require */
/* eslint-disable no-unused-expressions */
const dotenv = require('dotenv');

dotenv.config().parsed;

module.exports = {
  version: '1.0',
  env: process.env.NODE_ENV,
  port: process.env.NODE_PORT,

  isCronEnabled: process.env.IS_CRON_ENABLED,
  runJobsOnBootUp: process.env.RUN_JOBS_ON_BOOTUP,

  secretKey: process.env.SECRET_KEY,
  verificationSecretKey: process.env.VERIFICATION_SECRET_KEY,
  isEventServiceEnabled: process.env.IS_EVENT_SERVICE_ENABLED,

  awsRegion: process.env.AWS_REGION,
  aws: {
    sqs: {
      appEventSqsName: process.env.APP_EVENT_SQS_NAME,
    },
    dynamodb: {
      region: process.env.AWS_REGION,
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  },
  // token definitions
  networkTokens: {
    coinGecko: {
      networkNameToIdMapping: {
        ethereum: 1,
        'polygon-pos': 137,
        // 'binance-smart-chain': 56,
        // avalanche: 43114,
        // 'arbitrum-one': 42161,
        // xdai: 100,
        // 'optimistic-ethereum': 10,
      },
    },
  },
  NOTIFICATIONS: {
    SLACK: {
      1: 'T01UWFUFQ6Q/B023GE4F056/dWtCGfRcdOKb6jGslty2kzqs',
      4: 'T01UWFUFQ6Q/B023GE4ARLY/PGX6uugMM6n9kMkRuzK1yr41',
    },
  },
  abis: {
    evm: {
      erc20: require('resources/abis/evm/erc20.json'),
    },
  },
  apiKeys: {
    coinGecko: process.env.COINGECKO_API_KEY,
    zapper: process.env.ZAPPER_API_KEY,
  },
  // all network related config should be defined here
  networks: {
    1: {
      networkName: 'mainnet',
      wsUrl: `wss://mainnet.infura.io/ws/v3/${process.env.INFURA_API_KEY}`,
      networkRpcUrl: `https://mainnet.infura.io/v3/${process.env.INFURA_API_KEY}`,
      ethGasStationApiKey: process.env.ETH_GAS_STATION_API_KEY,
      multiCallContract: '0x5Eb3fa2DFECdDe21C950813C665E9364fa609bD2',
    },
    999: {
      networkName: 'rinkeby',
      networkRpcUrl: `http://127.0.0.1:8545`,
      multiCallContract: '0x5Eb3fa2DFECdDe21C950813C665E9364fa609bD2', // mainnet fork contract address
    },
    4: {
      networkName: 'rinkeby',
      networkRpcUrl: `https://rinkeby.infura.io/v3/${process.env.INFURA_API_KEY}`,
      wsUrl: `wss://rinkeby.infura.io/ws/v3/${process.env.INFURA_API_KEY}`,
      multiCallContract: '0x809e4Ec7503a1Cc3A9A46D03702544B180501c80',
    },
    137: {
      networkName: 'polygon',
      networkRpcUrl: `https://polygon-mainnet.infura.io/v3/${process.env.INFURA_API_KEY}`,
      multiCallContract: '0x504293610af571675991fb38e77c23103b9a4984',
    },
    56: {
      networkName: 'binance-smart-chain',
      networkRpcUrl: `https://speedy-nodes-nyc.moralis.io/${process.env.MORALIS_API_KEY}/bsc/mainnet`,
    },
    43114: {
      networkName: 'avalanche',
      networkRpcUrl: `https://speedy-nodes-nyc.moralis.io/${process.env.MORALIS_API_KEY}/avalanche/mainnet`,
    },
    42161: {
      networkName: 'arbitrum',
      networkRpcUrl: `https://arbitrum-mainnet.infura.io/v3/${process.env.INFURA_API_KEY}`,
    },
    100: {
      networkName: 'xdai',
      networkRpcUrl: `https://rpc.xdaichain.com/`,
    },
    10: {
      networkName: 'optimism',
      networkRpcUrl: `https://optimism-mainnet.infura.io/v3/${process.env.INFURA_API_KEY}`,
    },
  },
};
