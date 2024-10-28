module.exports = {
  COINGECKO: {
    COIN_LIST_URL: 'https://pro-api.coingecko.com/api/v3/coins/list',
    MARKET_LIST_URL: 'https://pro-api.coingecko.com/api/v3/coins/markets',
    HISTORIC_PRICE_URL: 'https://pro-api.coingecko.com/api/v3/coins',
    SIMPLE_PRICE_URL: 'https://pro-api.coingecko.com/api/v3/simple/price',
  },
  SLACK: {
    URL: 'https://slack.com/api/chat.postMessage',
  },
  NETWORK_FEE: {
    POLYGON_URL: 'https://gasstation-mainnet.matic.network/',
  },
  SUPERFLUID: {
    NETWORKS: {
      137: 'https://subgraph-endpoints.superfluid.dev/polygon-mainnet/protocol-v1',
      56: 'https://subgraph-endpoints.superfluid.dev/bsc-mainnet/protocol-v1',
      43114: 'https://subgraph-endpoints.superfluid.dev/avalanche-c/protocol-v1',
      42161: 'https://subgraph-endpoints.superfluid.dev/arbitrum-one/protocol-v1',
      100: 'https://subgraph-endpoints.superfluid.dev/xdai-mainnet/protocol-v1',
      10: 'https://subgraph-endpoints.superfluid.dev/optimism-mainnet/protocol-v1',
      5: 'https://subgraph-endpoints.superfluid.dev/goerli/protocol-v1',
    },
  },
  COINSHIFT_V1: {
    GET_ENCRYPTION_KEY_DATA: 'users/get-parcel-safes',
    GET_OWNER_SAFE_ADDRESSES: 'users/get-owner-safe-addresses',
    LOGIN: 'users/login',
    GET_SAFES: 'users/get-safes',
    TRANSACTIONS: 'transactions/multisig/adminGet',
    CONTACTS: 'people/adminGet',
  },

  PORTFOLIO_HISTORY_SERVICE: {
    JOBS: 'jobs',
  },
  LIVE_PORTFOLIO_SERVICE: {
    NFT: 'NFT',
    portfolio: 'portfolio',
    collection: 'collection',
  },
  POSTCARD_SERVICE: {
    REQUEST_BOT_AUTHORIZATION_URL: 'v1/bot/url',
    APPROVE_COINSHIFT_BOT: 'v1/bot/generate/token',
    GET_ORG_CHANNELS: 'v1/recipient/status',
    GET_ACCOUNT_CHANNELS: 'v1/recipient/status',
    DELETE_CHANNEL: 'v1/recipient/delete',
  },
  COINSHIFT_V2: {
    BLOG_FEATURE_PROPOSALS: '/feature-spotlight-proposals',
    DOCS_FAQ_FAILED_TX: '/faqs#why-do-transactions-fail-in-blockchain',
  },
};
