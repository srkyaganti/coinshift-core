const READ_FILE = false;
const { define } = require('src/containerHelper');
const coinResourceFile = require('resources/network-tokens/coins.json');
const symbolResourceFile = require('resources/network-tokens/symbols.json');

module.exports = define('coinGeckoApiIntegrationService', ({ config, cache, date, utils, logger, constants: { URLS, cacheKeys }, httpClient }) => {
  const PAGE_SIZE = 250;
  const APPLICATION_JSON_HEADERS = { accept: 'application/json' };
  const TIMEOUT = 60000;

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

  const getMostUsedCoins = async ({ page }) => {
    if (config.env === 'development' && READ_FILE) {
      return symbolResourceFile;
    }
    const params = {
      order: 'market_cap_desc',
      vs_currency: 'usd',
      per_page: 250,
      page,
      sparkline: false,
      x_cg_pro_api_key: config.apiKeys.coinGecko,
    };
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

  const getAllCoinPrices = async (ids) => {
    const chunks = utils.chunk(ids, PAGE_SIZE);

    const result = [];

    for (let page = 0; page < chunks.length; page++) {
      const params = {
        order: 'market_cap_desc',
        vs_currency: 'usd',
        ids: chunks[page].join(','),
        sparkline: false,
        x_cg_pro_api_key: config.apiKeys.coinGecko,
      };

      try {
        const response = await httpClient.get({
          url: URLS.COINGECKO.MARKET_LIST_URL,
          data: params,
          headers: APPLICATION_JSON_HEADERS,
          options: { timeout: TIMEOUT },
        });

        if (response.status === 200) {
          logger.info(`Page ${page} Coin Prices are fetched successfully`);
          result.push(...(response.data ?? []));
        } else {
          logger.error(`Failed to fetch prices for page ${page} with status`, response.status);
        }
      } catch (err) {
        logger.error(`Failed to fetch prices for page ${page} with error`, err);
      }
    }

    return result;
  };

  const getHistoricChangesLinearly = async ({ sourceId, historicDate }) => {
    const formattedTime = date.timestampToMomentDate(historicDate).format('DD-MM-YYYY');
    const key = cacheKeys.historicPrice(sourceId, formattedTime);
    const price = await cache.get(key);
    if (!!price) {
      return price;
    }
    const response = await httpClient
      .get({
        url: `${URLS.COINGECKO.HISTORIC_PRICE_URL}/${sourceId}/history`,
        data: { date: formattedTime, x_cg_pro_api_key: config.apiKeys.coinGecko },
        headers: APPLICATION_JSON_HEADERS,
        options: { timeout: TIMEOUT },
      })
      .catch((err) => {
        throw err;
      });
    if (response?.data?.market_data?.current_price?.usd) {
      const convertedPrice = response.data.market_data.current_price.usd;
      await cache.set(key, convertedPrice);
      return convertedPrice;
    }
    return 0;
  };

  return {
    getHistoricChangesLinearly,
    getAllCoins,
    getAllLogos,
    getAllCoinPrices,
    getMostUsedCoins,
  };
});
