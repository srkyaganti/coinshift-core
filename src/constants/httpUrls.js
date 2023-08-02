module.exports = {
  ZAPPER: {
    PAST_TRANSACTION_LIST_URL: 'https://api.zapper.fi/v2/transactions',
  },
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
      137: 'https://api.thegraph.com/subgraphs/name/superfluid-finance/protocol-v1-matic',
      56: 'https://api.thegraph.com/subgraphs/name/superfluid-finance/protocol-v1-bsc-mainnet',
      43114: 'https://api.thegraph.com/subgraphs/name/superfluid-finance/protocol-v1-avalanche-c',
      42161: 'https://api.thegraph.com/subgraphs/name/superfluid-finance/protocol-v1-arbitrum-one',
      100: 'https://api.thegraph.com/subgraphs/name/superfluid-finance/protocol-v1-xdai',
      10: 'https://api.thegraph.com/subgraphs/name/superfluid-finance/protocol-v1-optimism-mainnet',
      5: 'https://api.thegraph.com/subgraphs/name/superfluid-finance/protocol-v1-goerli',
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
