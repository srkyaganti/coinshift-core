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
    superTokenJob: process.env.CRON_CONFIG_SUPER_TOKEN_JOB,
    gelatoBotJob: process.env.CRON_CONFIG_GELATO_BOT_JOB,
    v1MigrationJob: process.env.CRON_CONFIG_V1_MIGRATION_JOB,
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

  indexer: {
    endpoint: process.env.INDEXER_SERVICE_ENDPOINT,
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
        'polygon-zkevm': 1101,
        base: 8453,
        celo: 42220,
      },
    },
  },

  NOTIFICATIONS: {
    SLACK: process.env.SLACK_CHANNEL_TOKEN,
    SLACK_CHANNEL: process.env.SLACK_CHANNEL_NAME,
  },

  apiKeys: {
    coinGecko: process.env.COINGECKO_API_KEY,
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
      accountExploreUrl: 'https://etherscan.io/address',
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
      accountExploreUrl: 'https://polygonscan.com/address',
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
      accountExploreUrl: 'https://bscscan.com/address',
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
      accountExploreUrl: 'https://snowtrace.io/address',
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
      accountExploreUrl: 'https://arbiscan.io/address',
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
      exploreUrl: 'https://gnosisscan.io/tx',
      explorerApiUrl: 'https://blockscout.com/xdai/mainnet/api',
      explorerApiKey: process.env.BLOCKSCOUT_API_KEY,
      accountExploreUrl: 'https://gnosisscan.io/address',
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
      accountExploreUrl: 'https://optimistic.etherscan.io/address',
      wsUrl: process.env.OPTIMISM_WS_URL,
      signMessageLibContract: '0xA65387F16B013cf2Af4605Ad8aA5ec25a2cbA3a2',
      shortName: 'oeth',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
    },
    1101: {
      networkName: 'polygon-zkevm',
      networkRpcUrl: process.env.POLYGON_ZKEVM_RPC_URL,
      exploreUrl: 'https://zkevm.polygonscan.com/tx/',
      explorerApiUrl: 'https://api-zkevm.polygonscan.com/api',
      explorerApiKey: process.env.POLYGON_ZKEVM_API_KEY,
      accountExploreUrl: 'https://zkevm.polygonscan.com/address',
      wsUrl: process.env.POLYGON_ZKEVM_WS_URL,
      signMessageLibContract: '0xA65387F16B013cf2Af4605Ad8aA5ec25a2cbA3a2',
      shortName: 'polygon-zkevm',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
    },
    8453: {
      networkName: 'base',
      networkRpcUrl: process.env.BASE_RPC_URL,
      exploreUrl: 'https://basescan.org/tx/',
      explorerApiUrl: 'https://api.basescan.org/api',
      explorerApiKey: process.env.BASE_API_KEY,
      accountExploreUrl: 'https://basescan.org/address',
      wsUrl: process.env.BASE_WS_URL,
      signMessageLibContract: '0x98FFBBF51bb33A056B08ddf711f289936AafF717',
      shortName: 'base',
      token: {
        defaultSymbol: '',
        defaultLogo: 'https://coinshift-core-assets.s3.amazonaws.com/default_logo_token.svg',
      },
    },
    42220: {
      networkName: 'celo',
      networkRpcUrl: process.env.CELO_RPC_URL,
      exploreUrl: 'https://celoscan.io/tx/',
      explorerApiUrl: 'https://api.celoscan.io/api',
      explorerApiKey: process.env.CELO_API_KEY,
      accountExploreUrl: 'https://celoscan.io/address',
      wsUrl: process.env.CELO_WS_URL,
      signMessageLibContract: '0x98FFBBF51bb33A056B08ddf711f289936AafF717',
      shortName: 'celo',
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

  gnosis: {
    webhook: {
      liveQueueUrl: process.env.GNOSIS_WEBHOOK_LIVE_QUEUE_URL,
      historicQueueUrl: process.env.GNOSIS_WEBHOOK_HISTORIC_QUEUE_URL,
    },
  },
};
