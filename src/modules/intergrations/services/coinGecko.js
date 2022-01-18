const READ_FILE = false;
const { define } = require('src/containerHelper');
const coinResourceFile = require('resources/network-tokens/coins.json');
const symbolResourceFile = require('resources/network-tokens/symbols.json');

module.exports = define(
  'coinGeckoApiIntegrationService',
  ({ config, logger, constants: { URLS }, httpClient }) => {
    const PAGE_SIZE = 250;
    const APPLICATION_JSON_HEADERS = { accept: 'application/json' };
    const TIMEOUT = 5000;

    const getAllCoins = async () => {
      if (config.env === 'development' && READ_FILE) {
        return coinResourceFile;
      }
      try {
        const response = await httpClient.get(
          URLS.COINGECKO.COIN_LIST_URL,
          { include_platform: true },
          {
            headers: APPLICATION_JSON_HEADERS,
            timeout: TIMEOUT,
          }
        );

        if (response.status !== 200) {
          logger.error(
            `Failed to fetch coins with status: ${response.status} and payload: ${response.data}`
          );
          return [];
        }
        if (response.status === 200) {
          logger.info(`All Coins fetched successfully`);
          return response.data;
        }
        return [];
      } catch (error) {
        logger.error(`Error in getting coingecko coins`, error);
        throw error;
      }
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
      };
      !ids && delete params.ids;
      try {
        const response = await httpClient.get(
          URLS.COINGECKO.MARKET_LIST_URL,
          params,
          {
            headers: APPLICATION_JSON_HEADERS,
            timeout: TIMEOUT,
          }
        );
        if (response.status !== 200) {
          logger.error(
            `Failed to fetch ${page} logos with status: ${response.status} and payload: ${response.data}`
          );
          return [];
        }
        if (response.status === 200) {
          const message = page
            ? `Page ${page} Logos are fetched successfully`
            : `Logos by ids are fetched successfully`;
          logger.info(message);
          return response.data;
        }
      } catch (error) {
        logger.error(`Error while getting all logos`, error);
        throw error.response.data;
      }
      return [];
    };

    const getAllCoinPrices = async () => {
      try {
        const allCoins = await getAllCoins();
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
          };

          const request = httpClient.get(
            URLS.COINGECKO.MARKET_LIST_URL,
            params,
            {
              headers: APPLICATION_JSON_HEADERS,
              timeout: TIMEOUT,
            }
          );

          requests.push(request);
        }

        const response = await Promise.all(requests).catch((err) => {
          throw err.response.data;
        });
        return response;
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
  }
);
