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

  cronConfig: {
    networkTokenJob: '* 0 0 * * *',
    networkTokenTopCoinsJob: '* 0 1 * * *',
    syncTokenPricesJob: '* 0 2 * * *',
    syncPastTransactions: '* */10 */2 * * *',
    syncSuperfluidPastTransactions: '* */20 */2 * * *',
    superTokenJob: '* 0 3 * * *',
    gelatoBotJob: '* 0 */6 * * *',
    v1MigrationJob: '* 0 4 * * *',
    gnosisApiSyncJob: '* */2 * * * *',
    gnosisOnchainSyncPastTransactions: '* */2 * * * *',
  },

  secretKey: process.env.SECRET_KEY,
  verificationSecretKey: process.env.VERIFICATION_SECRET_KEY,
  isEventServiceEnabled: process.env.IS_EVENT_SERVICE_ENABLED,

  buckets: {
    abis: process.env.ABIS_BUCKET,
  },

  gelato: {
    walletAddress: process.env.GELATO_WALLET_ADDRESS,
    privateKey: process.env.GELATO_WALLET_ADDRESS_PRIVATE_KEY,
  },

  gasEstimation: {
    walletAddress: process.env.GAS_ESTIMATION_WALLET_ADDRESS,
  },

  referral: {
    baseUrl: process.env.REFERRAL_BASE_URL,
  },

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

  // tenderly: {
  //   baseUrl: process.env.TENDERLY_BASE_URL,
  //   user: process.env.TENDERLY_USER,
  //   project: process.env.TENDERLY_PROJECT,
  //   accessKey: process.env.TENDERLY_ACCESS_KEY,
  // },

  coinshiftV1: {
    endpoint: 'https://staging-api-v2.coinshift.xyz/api/v1',
    username: 'tarun1475',
    password: 'anubhavtarunadmin',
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
  NOTIFICATIONS: {
    SLACK: {
      production: 'REDACTED',
      staging: 'REDACTED',
      development: 'REDACTED',
      local: 'REDACTED',
    },
    SLACK_CHANNEL: {
      production: 'multisafe_prod',
      staging: 'stage_channel',
      development: 'stage_channel',
      local: 'stage_channel',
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
      networkRpcUrl: `https://eth-mainnet.alchemyapi.io/v2/Bk5Ouj93GrT8hjeTFiOo9Qx3fjrl9VPH`,
      ethGasStationApiKey: process.env.ETH_GAS_STATION_API_KEY,
      multiCallContract: '0x5Eb3fa2DFECdDe21C950813C665E9364fa609bD2',
      wsUrl: `wss://eth-mainnet.alchemyapi.io/v2/Bk5Ouj93GrT8hjeTFiOo9Qx3fjrl9VPH`,
      pollTimeInMs: 5000,
      shortName: 'eth',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 250_000,
        ADD_OWNER: 10000,
        REMOVE_OWNER: 10000,
        CHANGE_THRESHOLD: 10000,
        REPLACE_OWNER: 10000,
        ADD_SAFE: 40000,
        BASE_GAS: 100000,
      },
    },
    137: {
      networkName: 'polygon',
      networkRpcUrl: `https://polygon-mainnet.g.alchemy.com/v2/JEjQI8xPBy3ymlD97S7JiJZlrDH_FFMG`,
      multiCallContract: '0x504293610af571675991fb38e77c23103b9a4984',
      wsUrl: `wss://polygon-mainnet.g.alchemy.com/v2/JEjQI8xPBy3ymlD97S7JiJZlrDH_FFMG`,
      pollTimeInMs: 1000,
      shortName: 'matic',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 250_000,
        ADD_OWNER: 10000,
        REMOVE_OWNER: 10000,
        CHANGE_THRESHOLD: 10000,
        REPLACE_OWNER: 10000,
        ADD_SAFE: 270000,
        BASE_GAS: 100000,
        SUPER_TOKEN_OUTGOING_STREAM: 10_00_000,
        SUPER_TOKEN_STOP_STREAM: 10_00_000,
        SUPER_TOKEN_UPDATE_STREAM: 10_00_000,
      },
    },
    80001: {
      networkName: 'polygon',
      networkRpcUrl: `https://polygon-mumbai.g.alchemy.com/v2/JEjQI8xPBy3ymlD97S7JiJZlrDH_FFMG`,
      multiCallContract: '0x504293610af571675991fb38e77c23103b9a4984',
      wsUrl: `wss://rpc-mumbai.matic.today`,
      pollTimeInMs: 1000,
      shortName: 'matic',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 40000,
        ADD_OWNER: 10000,
        REMOVE_OWNER: 10000,
        CHANGE_THRESHOLD: 10000,
        REPLACE_OWNER: 10000,
        ADD_SAFE: 270000,
        BASE_GAS: 100000,
        SUPER_TOKEN_OUTGOING_STREAM: 10_00_000,
        SUPER_TOKEN_STOP_STREAM: 10_00_000,
        SUPER_TOKEN_UPDATE_STREAM: 10_00_000,
      },
    },
    56: {
      networkName: 'binance-smart-chain',
      networkRpcUrl: `https://rpc.ankr.com/bsc/86b90f6c485a73647fbe33ed0d18680a1eeeb94e4dfc02afce87b75456ea79f0`,
      exploreUrl: 'https://bscscan.com/tx/',
      accountExploreUrl: 'https://bscscan.com/address/',
      multiCallContract: '0x2cC1971Ed2aB00BF83c9d800051Cfc2E409f865a',
      wsUrl: `wss://rpc.ankr.com/bsc/ws/86b90f6c485a73647fbe33ed0d18680a1eeeb94e4dfc02afce87b75456ea79f0`,
      pollTimeInMs: 1000,
      shortName: 'bnb',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 250_000,
        ADD_OWNER: 40000,
        REMOVE_OWNER: 40000,
        CHANGE_THRESHOLD: 40000,
        REPLACE_OWNER: 40000,
        ADD_SAFE: 40000,
        BASE_GAS: 100000,
        SUPER_TOKEN_OUTGOING_STREAM: 10_00_000,
        SUPER_TOKEN_STOP_STREAM: 10_00_000,
        SUPER_TOKEN_UPDATE_STREAM: 10_00_000,
      },
    },
    43114: {
      networkName: 'avalanche',
      // networkRpcUrl: `https://dark-muddy-sound.avalanche-mainnet.quiknode.pro/56da60c9bd095ac4a2fa07c1643e4c1d8c4294b1/`,
      networkRpcUrl: `https://rpc.ankr.com/avalanche/86b90f6c485a73647fbe33ed0d18680a1eeeb94e4dfc02afce87b75456ea79f0`,
      exploreUrl: 'https://snowtrace.io/tx/',
      accountExploreUrl: 'https://snowtrace.io/address/',
      multiCallContract: '0x2b14Cd0A35B08dED055F22f0173ffe23AaEB8967',
      pollTimeInMs: 1000,
      // wsUrl: `wss://dark-muddy-sound.avalanche-mainnet.quiknode.pro/56da60c9bd095ac4a2fa07c1643e4c1d8c4294b1/`,
      wsUrl: `wss://rpc.ankr.com/avalanche/ws/86b90f6c485a73647fbe33ed0d18680a1eeeb94e4dfc02afce87b75456ea79f0`,
      shortName: 'avax',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 250_000,
        ADD_OWNER: 40000,
        REMOVE_OWNER: 40000,
        CHANGE_THRESHOLD: 40000,
        REPLACE_OWNER: 40000,
        ADD_SAFE: 40000,
        BASE_GAS: 100000,
        SUPER_TOKEN_OUTGOING_STREAM: 10_00_000,
        SUPER_TOKEN_STOP_STREAM: 10_00_000,
        SUPER_TOKEN_UPDATE_STREAM: 10_00_000,
      },
    },
    42161: {
      networkName: 'arbitrum',
      networkRpcUrl: `https://arb-mainnet.g.alchemy.com/v2/vPSAvo4X-gt3S0neTTPysVIBlr0ZdEwA`,
      exploreUrl: 'https://arbiscan.io/tx/',
      accountExploreUrl: 'https://arbiscan.io/address/',
      multiCallContract: '0x43B6CA5Bdf77eE13E6D4dDFbAE003b4e2A5d8F1F',
      wsUrl: `wss://arb-mainnet.g.alchemy.com/v2/vPSAvo4X-gt3S0neTTPysVIBlr0ZdEwA`,
      pollTimeInMs: 1000,
      shortName: 'arb1',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 250_000,
        ADD_OWNER: 800_000,
        REMOVE_OWNER: 800_000,
        CHANGE_THRESHOLD: 800_000,
        REPLACE_OWNER: 800_000,
        ADD_SAFE: 100000,
        BASE_GAS: 700_000,
        SUPER_TOKEN_OUTGOING_STREAM: 20_00_000,
        SUPER_TOKEN_STOP_STREAM: 20_00_000,
        SUPER_TOKEN_UPDATE_STREAM: 20_00_000,
      },
    },
    100: {
      networkName: 'xdai',
      networkRpcUrl: `https://dawn-winter-sky.xdai.quiknode.pro/7a38899eea8639a920147820b5c8b9aea803cb9f`,
      multiCallContract: '0xD9258d391a8520754d6974A558a0d7Dd293D6f66',
      wsUrl: `wss://dawn-winter-sky.xdai.quiknode.pro/7a38899eea8639a920147820b5c8b9aea803cb9f`,
      pollTimeInMs: 1000,
      shortName: 'gno',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 250_000,
        ADD_OWNER: 10000,
        REMOVE_OWNER: 10000,
        CHANGE_THRESHOLD: 10000,
        REPLACE_OWNER: 10000,
        ADD_SAFE: 40000,
        BASE_GAS: 100000,
        SUPER_TOKEN_OUTGOING_STREAM: 10_00_000,
        SUPER_TOKEN_STOP_STREAM: 10_00_000,
        SUPER_TOKEN_UPDATE_STREAM: 10_00_000,
      },
    },
    10: {
      networkName: 'optimism',
      networkRpcUrl: `https://opt-mainnet.g.alchemy.com/v2/HYT8aHK02cj7TInUs5iGXPxZwTMQNDuU`,
      multiCallContract: '0x616c8A1a3D8a10611286C60b30E60d0B03F835B8',
      wsUrl: `wss://opt-mainnet.g.alchemy.com/v2/HYT8aHK02cj7TInUs5iGXPxZwTMQNDuU`,
      pollTimeInMs: 1000,
      shortName: 'oeth',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 250_000,
        ADD_OWNER: 10000,
        REMOVE_OWNER: 10000,
        CHANGE_THRESHOLD: 10000,
        REPLACE_OWNER: 10000,
        ADD_SAFE: 40000,
        BASE_GAS: 100000,
        SUPER_TOKEN_OUTGOING_STREAM: 10_00_000,
        SUPER_TOKEN_STOP_STREAM: 10_00_000,
        SUPER_TOKEN_UPDATE_STREAM: 10_00_000,
      },
    },
    5: {
      networkName: 'goerli',
      networkRpcUrl: `https://eth-goerli.g.alchemy.com/v2/96H6b6o5PuPNf5NfDvGfOABK6jxS3Ki9`,
      exploreUrl: 'https://goerli.etherscan.io/tx/',
      explorerApiUrl: 'https://goerli.etherscan.io/api',
      explorerApiKey: process.env.GOERLI_ETHERSCAN_API_KEY,
      accountExploreUrl: 'https://goerli.etherscan.io/address/',
      multiCallContract: '0xD9258d391a8520754d6974A558a0d7Dd293D6f66',
      wsUrl: `wss://eth-goerli.g.alchemy.com/v2/96H6b6o5PuPNf5NfDvGfOABK6jxS3Ki9`,
      pollTimeInMs: 1000,
      shortName: 'GoerliETH',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
      estimatedGas: {
        ERC20_OUTGOING: 250_000,
        ADD_OWNER: 40000,
        REMOVE_OWNER: 40000,
        CHANGE_THRESHOLD: 40000,
        REPLACE_OWNER: 40000,
        ADD_SAFE: 40000,
        BASE_GAS: 100000,
        SUPER_TOKEN_OUTGOING_STREAM: 10_00_000,
        SUPER_TOKEN_STOP_STREAM: 10_00_000,
        SUPER_TOKEN_UPDATE_STREAM: 10_00_000,
      },
    },
  },
  adminToken: `83ddbf1d-d459-4586-ab87-14b848befd82`,
};
