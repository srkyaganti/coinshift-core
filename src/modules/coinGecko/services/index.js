const { define } = require('src/containerHelper');
const { default: axios } = require('axios');

module.exports = define('coinGeckoService', ({ logger }) => {
  const getAllTokensMarketData = async ({ pages, tokensPerPage }) => {
    const promises = [];
    for (let page = 1; page <= pages; page++) {
      const params = {
        order: 'market_cap_desc',
        vs_currency: 'usd',
        per_page: tokensPerPage,
        page,
        sparkline: false,
      };

      promises.push(
        axios.get('https://api.coingecko.com/api/v3/coins/markets', {
          params,
          headers: { accept: 'application/json' },
          timeout: 5000,
        })
      );
    }

    const response = await Promise.all(promises);

    return response.map((e) => e.data).flat();
  };

  const getTokenList = async ({ includePlatform = true }) => {
    const axios = require('axios').default;

    const response = await axios.get(
      'https://api.coingecko.com/api/v3/coins/list',
      {
        params: { include_platform: includePlatform },
        headers: { accept: 'application/json' },
        timeout: 5000,
      }
    );

    if (response.status !== 200) {
      const message = `Failed to fetch coins with status: ${response.status} and payload: ${response.data}`;
      throw new Error(message);
    }

    return response.data;
  };

  const getLogoUrls = async (marketData) => {
    return marketData.map(({ id, image: logoUrl }) => ({ id, logoUrl }));
  };

  const getTokenPrices = async (marketData) => {
    return marketData.map(({ id, current_price: priceInUsd }) => ({
      id,
      priceInUsd,
    }));
  };

  return {
    getTokenList,
    getLogoUrls,
    getTokenPrices,
    getAllTokensMarketData,
  };
});
