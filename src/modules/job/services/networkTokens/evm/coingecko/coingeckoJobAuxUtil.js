const { define } = require('src/containerHelper');

module.exports = define(
  'coingeckoJobAuxUtil',
  ({ utils, networkTokenService, networkTokenDecimalAbiService, coinGeckoApiIntegrationService, logger }) => {
    function _arrayToMap(array) {
      const map = new Map();
      if (array.length) {
        for (const item of array) {
          item && map.set(item.id, item.image);
        }
      }
      return map;
    }

    async function getLogosMapByIds(chunksArr) {
      const allSymbolsPromises = [];
      let allSymbols = [];
      try {
        for (let i = 0; i < chunksArr.length; i++) {
          const params = { ids: chunksArr[i].join(',') };
          allSymbolsPromises.push(utils.retryApi('COIN GECKO GET LOGO BY IDS', coinGeckoApiIntegrationService.getAllLogos(params)));
        }
        allSymbols = await Promise.all(allSymbolsPromises)
          .then((res) => res)
          .catch((err) => {
            throw err;
          });
        allSymbols = allSymbols && allSymbols.flat();
      } catch (error) {
        logger.error(`Error in getting logos by ids`, error);
      }
      return _arrayToMap(allSymbols);
    }

    const getDecimalInfoMap = async ({ networkTokenMappingForDecimalInfo }) => {
      let decimalInfoMap = {};
      for (const [networkId, addresses] of Object.entries(networkTokenMappingForDecimalInfo)) {
        const promisesArr = [];
        const chunkAddresses = utils.chunk(addresses, 1000);
        logger.info(`Started getting decimal for networkId ${networkId} of total length of addresses ${addresses.length}`);
        for (const a of chunkAddresses) {
          promisesArr.push(networkTokenDecimalAbiService.getTokenDecimals(networkId, a));
        }
        const decimalPromises = await Promise.all(promisesArr).catch((err) => {
          logger.error(`Error while collecting decimal for networkId ${networkId}`, err);
        });
        const decimals = decimalPromises && decimalPromises.flat();
        if (decimals && decimals.length > 0) {
          const [decimals0] = decimals;
          decimalInfoMap = { ...decimalInfoMap, ...decimals0 };
        }
      }
      return decimalInfoMap;
    };

    async function getAllNetworkTokens() {
      const tokenList = {};
      const results = await networkTokenService.findAttributesByFilters(
        [
          'id',
          'networkId',
          'name',
          'symbol',
          'address',
          'source',
          'sourceId',
          'logoUrl',
          'decimal',
          'networkType',
          'decimal',
          'isActive',
          'priceSource',
          'priceSourceId',
          'created_at',
          'updated_at',
        ],
        {}
      );
      for (const tokenObj of results) {
        tokenList[`${tokenObj.networkId}_${tokenObj.address}`] = tokenObj;
      }
      return tokenList;
    }

    return {
      getDecimalInfoMap,
      getLogosMapByIds,
      getAllNetworkTokens,
    };
  }
);
