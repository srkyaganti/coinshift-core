module.exports = {
  version: '1.0',
  env: process.env.NODE_ENV,

  port: process.env.NODE_PORT,

  isCronEnabled: process.env.IS_CRON_ENABLED,
  runJobsOnBootUp: process.env.RUN_JOBS_ON_BOOTUP,

  cronConfig: {
    networkTokenJob: process.env.CRON_CONFIG_NETWORK_TOKEN_JOB,
    networkTokenTopCoinsJob: process.env.CRON_CONFIG_NETWORK_TOKEN_TOP_COINS_JOB,
    syncTokenPricesJob: process.env.CRON_CONFIG_SYNC_TOKEN_PRICES_JOB,
    syncPastTransactions: process.env.CRON_CONFIG_SYNC_PAST_TRANSACTIONS,
    syncSuperfluidPastTransactions: process.env.CRON_CONFIG_SYNC_SUPERFLUID_PAST_TRANSACTIONS,
    superTokenJob: process.env.CRON_CONFIG_SUPER_TOKEN_JOB,
    gelatoBotJob: process.env.CRON_CONFIG_GELATO_BOT_JOB,
    v1MigrationJob: process.env.CRON_CONFIG_V1_MIGRATION_JOB,
    gnosisApiSyncJob: process.env.CRON_CONFIG_GNOSIS_API_SYNC_JOB,
    gnosisOnchainSyncPastTransactions: process.env.CRON_CONFIG_GNOSIS_ONCHAIN_SYNC_PAST_TRANSACTIONS,
  },

  secretKey: process.env.SECRET_KEY,
  verificationSecretKey: process.env.VERIFICATION_SECRET_KEY,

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
      appEventSqsUrl: process.env.APP_EVENT_SQS_URL,
    },
  },

  WSServerBaseUrl: process.env.WS_BASE_URL,
  WSServerHealthCheckUrl: process.env.WS_HEALTH_CHECK_URL,

  coinshiftV1: {
    endpoint: process.env.COINSHIFT_V1_ENDPOINT,
    username: process.env.COINSHIFT_V1_USERNAME,
    password: process.env.COINSHIFT_V1_PASSWORD,
  },
  coinshiftV2: {
    baseUrl: process.env.COINSHIFT_BASE_URL,
    blogUrl: process.env.COINSHIFT_BLOG_BASE_URL,
    docsUrl: process.env.COINSHIFT_DOCS_BASE_URL,
  },
  portfolioHistory: {
    endpoint: process.env.COINSHIFT_PORTFOLIO_HISTORY_SERVICE_ENDPOINT,
    clientId: process.env.COINSHIFT_PORTFOLIO_HISTORY_SERVICE_CLIENT_ID,
    clientSecret: process.env.COINSHIFT_PORTFOLIO_HISTORY_SERVICE_CLIENT_SECRET,
  },

  postcard: {
    endpoint: process.env.COINSHIFT_POSTCARD_SERVICE_ENDPOINT,
    clientId: process.env.COINSHIFT_POSTCARD_CLIENT_ID,
    clientSecret: process.env.COINSHIFT_POSTCARD_SERVICE_CLIENT_SECRET,
    notificationSQSURL: process.env.COINSHIFT_POSTCARD_NOTIFICATION_SQS_URL,
  },

  enrichment: {
    endpoint: process.env.COINSHIFT_ENRICHMENT_SERVICE_ENDPOINT,
    clientId: process.env.COINSHIFT_ENRICHMENT_SERVICE_CLIENT_ID,
    clientSecret: process.env.COINSHIFT_ENRICHMENT_SERVICE_CLIENT_SECRET,
  },

  livePortfolio: {
    endpoint: process.env.COINSHIFT_LIVE_PORTFOLIO_SERVICE_ENDPOINT,
    clientId: process.env.COINSHIFT_LIVE_PORTFOLIO_SERVICE_CLIENT_ID,
    clientSecret: process.env.COINSHIFT_LIVE_PORTFOLIO_SERVICE_CLIENT_SECRET,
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
    SLACK: process.env.SLACK_CHANNEL_TOKEN,
    SLACK_CHANNEL: process.env.SLACK_CHANNEL_NAME,
  },

  apiKeys: {
    coinGecko: process.env.COINGECKO_API_KEY,
    zapper: process.env.ZAPPER_API_KEY,
  },

  estimatedGas: {
    ERC20_OUTGOING: 50_000,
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

  // all network related config should be defined here
  networks: {
    1: {
      networkName: 'mainnet',
      networkRpcUrl: process.env.MAINNET_RPC_URL,
      exploreUrl: 'https://etherscan.io/tx/',
      explorerApiUrl: 'https://api.etherscan.io/api',
      explorerApiKey: process.env.ETHERSCAN_API_KEY,
      accountExploreUrl: 'https://etherscan.io/address/',
      multiCallContract: '0x5Eb3fa2DFECdDe21C950813C665E9364fa609bD2',
      wsUrl: process.env.MAINNET_WS_URL,
      signMessageLibContract: '0xA65387F16B013cf2Af4605Ad8aA5ec25a2cbA3a2',
      shortName: 'eth',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
    },
    137: {
      networkName: 'polygon',
      networkRpcUrl: process.env.POLYGON_RPC_URL,
      exploreUrl: 'https://polygonscan.com/tx/',
      explorerApiUrl: 'https://api.polygonscan.com/api',
      explorerApiKey: process.env.POLYGON_SCAN_API_KEY,
      accountExploreUrl: 'https://polygonscan.com/address/',
      multiCallContract: '0x504293610af571675991fb38e77c23103b9a4984',
      wsUrl: process.env.POLYGON_WS_URL,
      signMessageLibContract: '0xA65387F16B013cf2Af4605Ad8aA5ec25a2cbA3a2',
      shortName: 'matic',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
    },
    56: {
      networkName: 'binance-smart-chain',
      networkRpcUrl: process.env.BNB_CHAIN_RPC_URL,
      exploreUrl: 'https://bscscan.com/tx/',
      explorerApiUrl: 'https://api.bscscan.com/api',
      explorerApiKey: process.env.BSC_SCAN_API_KEY,
      accountExploreUrl: 'https://bscscan.com/address/',
      multiCallContract: '0x2cC1971Ed2aB00BF83c9d800051Cfc2E409f865a',
      wsUrl: process.env.BNB_CHAIN_WS_URL,
      signMessageLibContract: '0xA65387F16B013cf2Af4605Ad8aA5ec25a2cbA3a2',
      shortName: 'bnb',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
    },
    43114: {
      networkName: 'avalanche',
      networkRpcUrl: process.env.AVALANCHE_RPC_URL,
      exploreUrl: 'https://snowtrace.io/tx/',
      explorerApiUrl: 'https://api.snowtrace.io/api',
      explorerApiKey: process.env.SNOWTRACE_API_KEY,
      accountExploreUrl: 'https://snowtrace.io/address/',
      multiCallContract: '0x2b14Cd0A35B08dED055F22f0173ffe23AaEB8967',
      wsUrl: process.env.AVALANCHE_WS_URL,
      signMessageLibContract: '0xA65387F16B013cf2Af4605Ad8aA5ec25a2cbA3a2',
      shortName: 'avax',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
    },
    42161: {
      networkName: 'arbitrum',
      networkRpcUrl: process.env.ARBITRUM_RPC_URL,
      exploreUrl: 'https://arbiscan.io/tx/',
      explorerApiUrl: 'https://api.arbiscan.io/api',
      explorerApiKey: process.env.ARBISCAN_API_KEY,
      accountExploreUrl: 'https://arbiscan.io/address/',
      multiCallContract: '0x43B6CA5Bdf77eE13E6D4dDFbAE003b4e2A5d8F1F',
      wsUrl: process.env.ARBITRUM_WS_URL,
      signMessageLibContract: '0xA65387F16B013cf2Af4605Ad8aA5ec25a2cbA3a2',
      shortName: 'arb1',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
    },
    100: {
      networkName: 'xdai',
      networkRpcUrl: process.env.GNOSIS_CHAIN_RPC_URL,
      exploreUrl: 'https://blockscout.com/xdai/mainnet/tx/',
      explorerApiUrl: 'https://blockscout.com/eth/mainnet/api',
      explorerApiKey: process.env.BLOCKSCOUT_API_KEY,
      accountExploreUrl: 'https://blockscout.com/xdai/mainnet/address/',
      multiCallContract: '0xD9258d391a8520754d6974A558a0d7Dd293D6f66',
      wsUrl: process.env.GNOSIS_CHAIN_WS_URL,
      signMessageLibContract: '0xA65387F16B013cf2Af4605Ad8aA5ec25a2cbA3a2',
      shortName: 'gno',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
    },
    10: {
      networkName: 'optimism',
      networkRpcUrl: process.env.OPTIMISM_RPC_URL,
      exploreUrl: 'https://optimistic.etherscan.io/tx/',
      explorerApiUrl: 'https://api-optimistic.etherscan.io/api',
      explorerApiKey: process.env.OPTIMISTIC_ETHERSCAN_API_KEY,
      accountExploreUrl: 'https://optimistic.etherscan.io/address/',
      multiCallContract: '0x616c8A1a3D8a10611286C60b30E60d0B03F835B8',
      wsUrl: process.env.OPTIMISM_WS_URL,
      signMessageLibContract: '0xA65387F16B013cf2Af4605Ad8aA5ec25a2cbA3a2',
      shortName: 'oeth',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
    },
    5: {
      networkName: 'goerli',
      networkRpcUrl: process.env.GOERLI_RPC_URL,
      exploreUrl: 'https://goerli.etherscan.io/tx/',
      explorerApiUrl: 'https://goerli.etherscan.io/api',
      explorerApiKey: process.env.GOERLI_ETHERSCAN_API_KEY,
      accountExploreUrl: 'https://goerli.etherscan.io/address/',
      multiCallContract: '0xD9258d391a8520754d6974A558a0d7Dd293D6f66',
      wsUrl: process.env.GOERLI_WS_URL,
      shortName: 'GoerliETH',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
    },
  },
  adminToken: process.env.ADMIN_TOKEN,
  signingMessageConfig: {
    uri: process.env.SIGNING_MESSAGE_CONFIG_URI,
    domain: process.env.SIGNING_MESSAGE_CONFIG_DOMAIN,
    version: process.env.SIGNING_MESSAGE_CONFIG_VERSION,
  },
  clientKeys: [process.env.API_CLIENT_KEY],
  clientSecrets: [process.env.API_CLIENT_SECRET],

  http: {
    proxy: {
      FIRE_AND_FORGET: {
        url: process.env.FIRE_AND_FORGET_PROXY_HOST,
        authToken: process.env.FIRE_AND_FORGET_PROXY_AUTH_TOKEN,
      },
      REQUEST_RESPONSE: {
        url: process.env.REQUEST_RESPONSE_PROXY_HOST,
        authToken: process.env.REQUEST_RESPONSE_PROXY_AUTH_TOKEN,
      },
    },
  },

  historicTransactionSyncConfig: {
    ZAPPER: {
      enableFiltering: (process.env.HISTORIC_TRANSACTION_SYNC_ZAPPER_ENABLE_FILTERING ?? '').toLowerCase() === 'true',
      filteredAccountIds: (process.env.HISTORIC_TRANSACTION_SYNC_ZAPPER_FILTERED_ACCOUNT_IDS ?? '').split(',').map((id) => id.trim()),
    },
  },
};
