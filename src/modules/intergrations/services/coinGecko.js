const axios = require('axios').default;

const READ_FILE = false;
const { define } = require('src/containerHelper');
const coinResourceFile = require('resources/network-tokens/coins.json');
const symbolResourceFile = require('resources/network-tokens/symbols.json');

module.exports = define(
  'coinGeckoApiIntegrationService',
  ({ config, logger }) => {
    const getAllCoins = async () => {
      if (config.env === 'development' && READ_FILE) {
        return coinResourceFile;
      }

      const response = await axios.get(
        'https://api.coingecko.com/api/v3/coins/list',
        {
          params: { include_platform: true },
          headers: { accept: 'application/json' },
          timeout: 5000,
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
      const response = await axios.get(
        'https://api.coingecko.com/api/v3/coins/markets',
        {
          params,
          headers: { accept: 'application/json' },
          timeout: 5000,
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
      return [];
    };

    return {
      getAllCoins,
      getAllLogos,
    };
  }
);
