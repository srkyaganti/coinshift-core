const { define } = require("../../containerHelper");
const {default: axios} = require("axios");

module.exports = define("coinGeckoService", ({ logger }) => {
  const _getAllTokensMarketData = async ({ pages, tokensPerPage }) => {
    const promises = [];
    for (let page = 1; page <= pages; page++) {
      const params = {
        order: "market_cap_desc",
        vs_currency: "usd",
        per_page: tokensPerPage,
        page,
        sparkline: false,
      };

      promises.push(
        axios.get("https://api.coingecko.com/api/v3/coins/markets", {
          params,
          headers: { accept: "application/json" },
          timeout: 5000
        })
      );
    }

    const response = await Promise.all(promises);

    return response.map(e => e.data).flat();
  }

  const getTokenList = async ({ includePlatform = true }) => {
    const axios = require('axios').default;

    const response = await axios.get("https://api.coingecko.com/api/v3/coins/list", {
        params: { include_platform: true },
        headers: { accept: "application/json" },
        timeout: 5000
      }
    );

    if (response.status !== 200) {
      const message = `Failed to fetch coins with status: ${response.status} and payload: ${response.data}`;
      throw new Error(message);
    }

    return response.data;
  };

  const getAllSymbols = async (tokensCount) => {
    const tokensPerPage = 250;
    const pages = Math.ceil(tokensCount/tokensPerPage);

    const marketData = _getAllTokensMarketData({ pages, tokensPerPage });

    //TODO: map the data to get coingecko id -> symbols
  };

  const getAllTokenPrices = async (tokensCount) => {
    const tokensPerPage = 250;
    const pages = Math.ceil(tokensCount/tokensPerPage);

    const marketData = _getAllTokensMarketData({ pages, tokensPerPage });

    //TODO: map the data to get market prices coingecko id -> symbols
  }

  return {
    getTokenList,
    getAllSymbols
  };
});
