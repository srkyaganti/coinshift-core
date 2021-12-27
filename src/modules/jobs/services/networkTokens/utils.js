const { define } = require('src/containerHelper');
const { TOKEN_DECIMAL_ABI_BATCH_SIZE } = require('./constants');

module.exports = define(
  'networkTokenJobUtil',
  ({
    config,
    utils,
    networkTokenService,
    networkTokenDecimalAbiService,
    coinGeckoApiIntegrationService,
    logger,
  }) => {
    function _arrayToMap(array) {
      const map = new Map();
      if (array.length) {
        for (const item of array) {
          map.set(item.id, item.image);
        }
      }
      return map;
    }

    async function getLogosMap(len) {
      try {
        const length = Math.ceil(len / 250);
        let allSymbols = [];
        for (let i = 0; i < length; i++) {
          const params = { page: i + 1 };
          allSymbols.push(
            await utils.retryApi(
              'COIN GECKO GET SYMBOL COIN PAGINATION ',
              coinGeckoApiIntegrationService.getAllLogos(params)
            )
          );
        }
        allSymbols = allSymbols.flat();
        return _arrayToMap(allSymbols);
      } catch (error) {
        logger.info(`Error in getting logos ${error.message}`);
        throw error;
      }
    }

    async function getLogosMapByIds(chunksArr) {
      try {
        let allSymbols = [];
        for (let i = 0; i < chunksArr.length; i++) {
          const params = { ids: chunksArr[i].join(',') };
          allSymbols.push(
            await utils.retryApi(
              'COIN GECKO GET LOGO BY IDS',
              coinGeckoApiIntegrationService.getAllLogos(params)
            )
          );
        }
        allSymbols = allSymbols.flat();
        return _arrayToMap(allSymbols);
      } catch (error) {
        logger.info(`Error in getting logos by ids ${error.message}`);
        throw error;
      }
    }

    const getDecimalInfoMap = async ({
      networkTokenMappingForDecimalInfo,
      decimalInfoMap,
    }) => {
      for (const [networkId, addresses] of Object.entries(
        networkTokenMappingForDecimalInfo
      )) {
        const chunkAddresses = utils.chunk(
          addresses,
          TOKEN_DECIMAL_ABI_BATCH_SIZE
        );
        logger.info(
          `Started getting decimal for networkId ${networkId} of total length of addresses ${addresses.length}`
        );
        for (const a of chunkAddresses) {
          const result = await networkTokenDecimalAbiService.getTokenDecimals(
            networkId,
            a
          );
          logger.info(
            `Token fetched successfully for networkId ${networkId} of address length ${
              Object.keys(result).length
            } `
          );
          // eslint-disable-next-line no-param-reassign
          decimalInfoMap = { ...decimalInfoMap, ...result };
        }
      }
      return decimalInfoMap;
    };

    function formNetworkTokenModel({
      networkId,
      id,
      name,
      symbol,
      address,
      source,
      symbolMap,
    }) {
      const payload = {
        networkId,
        name,
        symbol: symbol.toUpperCase(),
        address,
        source,
        sourceId: id,
        isActive: 1,
        logoUrl: symbolMap.get(id) || '',
      };
      const uniqueId = `${networkId}_${address}_${source}`;
      return {
        uniqueId,
        ...payload,
      };
    }

    async function getAllNetworkTokens() {
      const networkNameToIdMapping = Object.values(
        config.networkTokens.coinGecko.networkNameToIdMapping
      );
      const tokenList = {};
      for (const networkId of networkNameToIdMapping) {
        const results = await networkTokenService.findAllByNetworkId(networkId);
        for (const tokenObj of results) {
          tokenList[`${tokenObj.id}`] = true;
        }
      }
      return tokenList;
    }

    return {
      getDecimalInfoMap,
      getLogosMap,
      getLogosMapByIds,
      formNetworkTokenModel,
      getAllNetworkTokens,
    };
  }
);
