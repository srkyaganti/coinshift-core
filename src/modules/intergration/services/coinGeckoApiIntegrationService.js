const READ_FILE = false;
const { define } = require('src/containerHelper');
const coinResourceFile = require('resources/network-tokens/coins.json');
const symbolResourceFile = require('resources/network-tokens/symbols.json');

module.exports = define('coinGeckoApiIntegrationService', ({ config, logger, constants: { URLS }, httpClient }) => {
  const PAGE_SIZE = 250;
  const APPLICATION_JSON_HEADERS = { accept: 'application/json' };
  const TIMEOUT = 5000;

  const getAllCoins = async () => {
    if (config.env === 'development' && READ_FILE) {
      return coinResourceFile;
    }
    return httpClient
      .get({
        url: URLS.COINGECKO.COIN_LIST_URL,
        data: { include_platform: true, x_cg_pro_api_key: config.apiKeys.coinGecko },
        headers: APPLICATION_JSON_HEADERS,
        options: { timeout: TIMEOUT },
      })
      .then((response) => {
        logger.info(`All Coins fetched successfully`);
        return response.data;
      })
      .catch((err) => {
        logger.error(`Failed to fetch coins with status`, err);
        throw err;
      });
  };

  const getAllLogos = async ({ page, ids }) => {
    if (config.env === 'development' && READ_FILE) {
      return symbolResourceFile;
    }
    const params = {
      order: 'market_cap_desc',
      vs_currency: 'usd',
      per_page: 250,
      page,
      sparkline: false,
      ids,
      x_cg_pro_api_key: config.apiKeys.coinGecko,
    };
    !ids && delete params.ids;
    return httpClient
      .get({
        url: URLS.COINGECKO.MARKET_LIST_URL,
        data: params,
        headers: APPLICATION_JSON_HEADERS,
        options: { timeout: TIMEOUT },
      })
      .then((response) => {
        const message = page ? `Page ${page} Logos are fetched successfully` : `Logos by ids are fetched successfully`;
        logger.info(message);
        return response.data;
      })
      .catch((err) => {
        const message = page ? `Failed to fetch ${page} logos with error` : `Failed to fetch logos`;
        logger.error(message, err);
      });
  };

  const getAllCoinPrices = async () => {
    try {
      const allCoins = await getAllCoins().catch((err) => {
        throw err;
      });
      const totalCoins = allCoins.length;
      const totalPages = Math.ceil(totalCoins / PAGE_SIZE);
      const requests = [];
      for (let page = 1; page <= totalPages; page++) {
        const params = {
          order: 'market_cap_desc',
          vs_currency: 'usd',
          per_page: PAGE_SIZE,
          page,
          sparkline: false,
          x_cg_pro_api_key: config.apiKeys.coinGecko,
        };

        const request = httpClient.get({
          url: URLS.COINGECKO.MARKET_LIST_URL,
          data: params,
          headers: APPLICATION_JSON_HEADERS,
          options: { timeout: TIMEOUT },
        });

        requests.push(request);
      }

      const coins = await Promise.all(requests).catch((err) => {
        throw err?.message;
      });
      return coins;
    } catch (error) {
      logger.error(`Error while getting all coingecko prices`, error);
      throw error;
    }
  };

  return {
    getAllCoins,
    getAllLogos,
    getAllCoinPrices,
  };
});
