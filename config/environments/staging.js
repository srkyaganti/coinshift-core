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
  WSServerBaseUrl: process.env.WS_BASE_URL,
  WSServerHealthCheckUrl: process.env.WS_HEALTH_CHECK_URL,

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
<<<<<<< Updated upstream
      networkRpcUrl: `https://mainnet.infura.io/v3/${process.env.INFURA_API_KEY}`,
=======
      networkRpcUrl: `https://eth-mainnet.alchemyapi.io/v2/Bk5Ouj93GrT8hjeTFiOo9Qx3fjrl9VPH`,
      exploreUrl: 'https://etherscan.io/tx/',
>>>>>>> Stashed changes
      ethGasStationApiKey: process.env.ETH_GAS_STATION_API_KEY,
      multiCallContract: '0x5Eb3fa2DFECdDe21C950813C665E9364fa609bD2',
      wsUrl: `wss://mainnet.infura.io/ws/v3/${process.env.INFURA_API_KEY}`,
      pollTimeInMs: 5000,
      shortName: 'eth',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 40000,
        ADD_OWNER: 0,
        REMOVE_OWNER: 0,
        CHANGE_THRESHOLD: 0,
        SWAP_OWNER: 0,
        ADD_SAFE: 40000,
        BASE_GAS: 100000,
      },
    },
    4: {
      networkName: 'rinkeby',
      networkRpcUrl: `https://rinkeby.infura.io/v3/${process.env.INFURA_API_KEY}`,
      exploreUrl: 'https://rinkeby.etherscan.io/tx/',
      multiCallContract: '0x809e4Ec7503a1Cc3A9A46D03702544B180501c80',
      wsUrl: `wss://rinkeby.infura.io/ws/v3/${process.env.INFURA_API_KEY}`,
      pollTimeInMs: 1000,
      shortName: 'rin',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 40000,
        ADD_OWNER: 0,
        REMOVE_OWNER: 0,
        CHANGE_THRESHOLD: 0,
        SWAP_OWNER: 0,
        ADD_SAFE: 40000,
        BASE_GAS: 100000,
      },
    },
    137: {
      networkName: 'polygon',
<<<<<<< Updated upstream
      networkRpcUrl: `https://polygon-mainnet.infura.io/v3/${process.env.INFURA_API_KEY}`,
=======
      networkRpcUrl: `https://polygon-mainnet.g.alchemy.com/v2/JEjQI8xPBy3ymlD97S7JiJZlrDH_FFMG`,
      exploreUrl: 'https://polygonscan.com/tx/',
>>>>>>> Stashed changes
      multiCallContract: '0x504293610af571675991fb38e77c23103b9a4984',
      wsUrl: `wss://speedy-nodes-nyc.moralis.io/${process.env.MORALIS_API_KEY}/polygon/mainnet/ws`,
      pollTimeInMs: 1000,
      shortName: 'matic',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 40000,
        ADD_OWNER: 0,
        REMOVE_OWNER: 0,
        CHANGE_THRESHOLD: 0,
        SWAP_OWNER: 0,
        ADD_SAFE: 270000,
        BASE_GAS: 100000,
      },
    },
    56: {
      networkName: 'binance-smart-chain',
<<<<<<< Updated upstream
      networkRpcUrl: `https://speedy-nodes-nyc.moralis.io/${process.env.MORALIS_API_KEY}/bsc/mainnet`,
=======
      networkRpcUrl: `https://speedy-nodes-nyc.moralis.io/5a4e88912d28caf83d8cfc0a/bsc/mainnet/archive`,
      exploreUrl: 'https://bscscan.com/tx/',
>>>>>>> Stashed changes
      multiCallContract: '0x2cC1971Ed2aB00BF83c9d800051Cfc2E409f865a',
      wsUrl: `wss://speedy-nodes-nyc.moralis.io/${process.env.MORALIS_API_KEY}/bsc/mainnet/ws`,
      pollTimeInMs: 1000,
      shortName: 'bnb',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 40000,
        ADD_OWNER: 0,
        REMOVE_OWNER: 0,
        CHANGE_THRESHOLD: 0,
        SWAP_OWNER: 0,
        ADD_SAFE: 40000,
        BASE_GAS: 100000,
      },
    },
    43114: {
      networkName: 'avalanche',
<<<<<<< Updated upstream
      networkRpcUrl: `https://speedy-nodes-nyc.moralis.io/${process.env.MORALIS_API_KEY}/avalanche/mainnet`,
=======
      networkRpcUrl: `https://speedy-nodes-nyc.moralis.io/5a4e88912d28caf83d8cfc0a/avalanche/mainnet`,
      exploreUrl: 'https://snowtrace.io/tx/',
>>>>>>> Stashed changes
      multiCallContract: '0x2b14Cd0A35B08dED055F22f0173ffe23AaEB8967',
      pollTimeInMs: 1000,
      wsUrl: `wss://speedy-nodes-nyc.moralis.io/${process.env.MORALIS_API_KEY}/avalanche/mainnet/ws`,
      shortName: 'avax',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 40000,
        ADD_OWNER: 0,
        REMOVE_OWNER: 0,
        CHANGE_THRESHOLD: 0,
        SWAP_OWNER: 0,
        ADD_SAFE: 40000,
        BASE_GAS: 100000,
      },
    },
    42161: {
      networkName: 'arbitrum',
<<<<<<< Updated upstream
      networkRpcUrl: `https://arbitrum-mainnet.infura.io/v3/92a7f078825b4af388916dbe6547d4ec`,
=======
      networkRpcUrl: `https://speedy-nodes-nyc.moralis.io/5a4e88912d28caf83d8cfc0a/arbitrum/mainnet`,
      exploreUrl: 'https://arbiscan.io/tx/',
>>>>>>> Stashed changes
      multiCallContract: '0x43B6CA5Bdf77eE13E6D4dDFbAE003b4e2A5d8F1F',
      wsUrl: `wss://arb-mainnet.g.alchemy.com/v2/6828Yypvt_nae9HFCUQhQpNU_oq_KgXZ`,
      pollTimeInMs: 1000,
      shortName: 'arb1',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 100_000,
        ADD_OWNER: 0,
        REMOVE_OWNER: 0,
        CHANGE_THRESHOLD: 0,
        SWAP_OWNER: 0,
        ADD_SAFE: 100000,
        BASE_GAS: 700_000,
      },
    },
    100: {
      networkName: 'xdai',
<<<<<<< Updated upstream
      networkRpcUrl: `https://rpc.xdaichain.com/`,
=======
      networkRpcUrl: `https://dawn-winter-sky.xdai.quiknode.pro/7a38899eea8639a920147820b5c8b9aea803cb9f`,
      exploreUrl: 'https://blockscout.com/xdai/mainnet/tx/',
>>>>>>> Stashed changes
      multiCallContract: '0xD9258d391a8520754d6974A558a0d7Dd293D6f66',
      wsUrl: `wss://rpc.xdaichain.com/wss`,
      pollTimeInMs: 1000,
      shortName: 'gno',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 40000,
        ADD_OWNER: 0,
        REMOVE_OWNER: 0,
        CHANGE_THRESHOLD: 0,
        SWAP_OWNER: 0,
        ADD_SAFE: 40000,
        BASE_GAS: 100000,
      },
    },
    10: {
      networkName: 'optimism',
      networkRpcUrl: `https://opt-mainnet.g.alchemy.com/v2/HYT8aHK02cj7TInUs5iGXPxZwTMQNDuU`,
      exploreUrl: 'https://optimism.io/tx/',
      multiCallContract: '0x616c8A1a3D8a10611286C60b30E60d0B03F835B8',
      wsUrl: `wss://ws-mainnet.optimism.io`,
      pollTimeInMs: 1000,
      shortName: 'oeth',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 40000,
        ADD_OWNER: 0,
        REMOVE_OWNER: 0,
        CHANGE_THRESHOLD: 0,
        SWAP_OWNER: 0,
        ADD_SAFE: 40000,
        BASE_GAS: 100000,
      },
    },
  },
};
