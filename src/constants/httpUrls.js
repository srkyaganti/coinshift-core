module.exports = {
  ZAPPER: {
    PAST_TRANSACTION_LIST_URL: 'https://api.zapper.fi/v2/transactions',
  },
  COINGECKO: {
    COIN_LIST_URL: 'https://pro-api.coingecko.com/api/v3/coins/list',
    MARKET_LIST_URL: 'https://pro-api.coingecko.com/api/v3/coins/markets',
    HISTORIC_PRICE_URL: 'https://pro-api.coingecko.com/api/v3/coins',
  },
  SLACK: {
    URL: 'https://slack.com/api/chat.postMessage',
  },
  NETWORK_FEE: {
    POLYGON_URL: 'https://gasstation-mainnet.matic.network/',
  },
  SUPERFLUID: {
    NETWORKS: {
      4: 'https://api.thegraph.com/subgraphs/name/superfluid-finance/protocol-v1-rinkeby',
      137: 'https://api.thegraph.com/subgraphs/name/superfluid-finance/protocol-v1-matic',
      56: 'https://api.thegraph.com/subgraphs/name/superfluid-finance/protocol-v1-bsc-mainnet',
      43114: 'https://api.thegraph.com/subgraphs/name/superfluid-finance/protocol-v1-avalanche-c',
      42161: 'https://api.thegraph.com/subgraphs/name/superfluid-finance/protocol-v1-arbitrum-one',
      100: 'https://api.thegraph.com/subgraphs/name/superfluid-finance/protocol-v1-xdai',
      10: 'https://api.thegraph.com/subgraphs/name/superfluid-finance/protocol-v1-optimism-mainnet',
    },
  },
};
