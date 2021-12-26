const axios = require('axios').default;
const Web3 = require('web3');
const { MultiCall } = require('eth-multicall');
const READ_FILE = false;
const { define } = require('src/containerHelper');

module.exports = define('networkTokenApiService', ({ config, logger }) => {
  const getAllCoins = async () => {
    if (process.env.platform === 'dev' && READ_FILE) {
      return require('../../../../resources/network-tokens/coins.json');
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
      logger.log(`All Coins fetched successfully`);
      return response.data;
    }
  };

  const getAllLogos = async ({ page, ids }) => {
    if (process.env.platform === 'dev' && READ_FILE) {
      return require('../../../../resources/network-tokens/symbols.json');
    }
    let params = {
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
      let message = page
        ? `Page ${page} Logos are fetched successfully`
        : `Logos by ids are fetched successfully`;
      logger.log(message);
      return response.data;
    }
  };

  const getTokenDecimals = async (networkId, tokenAddresses) => {
    let result = {};
    const web3 = new Web3(
      new Web3.providers.HttpProvider(config.networks[networkId].networkRpcUrl)
    );
    const multiCallContract = config.networks[networkId].multiCallContract;
    const multicall = new MultiCall(web3, multiCallContract);

    const tokenInfo = [];
    tokenAddresses.forEach((address) => {
      try {
        const info = new web3.eth.Contract(
          config.gnosisSafeTokenAbi,
          address.trim()
        );
        tokenInfo.push({
          decimals: info.methods.decimals(),
          uniqueIdentifier: `${networkId}-${address}`,
        });
      } catch (error) {
        logger.error(
          `Failed to create token decimals request for address: ${address} with error`,
          error
        );
      }
    });
    const [tokenInfoResult] = await multicall.all([tokenInfo]);
    for (const tokenInfo of tokenInfoResult) {
      result[tokenInfo.uniqueIdentifier] = tokenInfo.decimals;
    }
    return result;
  };

  return {
    getAllCoins,
    getAllLogos,
    getTokenDecimals,
  };
});
