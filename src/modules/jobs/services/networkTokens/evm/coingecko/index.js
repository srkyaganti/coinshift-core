const { define } = require('src/containerHelper');

module.exports = define(
  'coingeckoJobAuxService',
  ({ config, utils, coingeckoJobAuxUtil, networkTokenJobUtilService, logger, coinGeckoApiIntegrationService }) => {
    const { networkNameToIdMapping } = config.networkTokens.coinGecko;

    const syncCoins = async (constants) => {
      const [bulkWriteRequests, networkTokenMappingForDecimalInfo] = [[], {}];
      try {
        const { SOURCE, NETWORK_TYPE, SYMBOL_RETRY_API_BATCH_SIZE, TOKEN_DECIMAL_ABI_BATCH_SIZE } = constants;
        let decimalInfoMap = {};
        const allTokensPromises = await utils.handlePromiseConcurrency(2, [
          coingeckoJobAuxUtil.getAllNetworkTokens(),
          coinGeckoApiIntegrationService.getAllCoins(),
        ]);
        const [networkList, allCoins] = allTokensPromises;
        logger.info(`${allCoins.length} coins fetched succesfully of length`);
        let symbolMap = {};
        // if (!Object.keys(networkList).length) {
        //   symbolMap = await coingeckoJobAuxUtil.getLogosMap(allCoins.length);
        //   logger.info(`${Object.keys(symbolMap).length} logos are fetched successfully`);
        // }
        allCoins
          .filter((e) => Object.keys(e.platforms).length)
          .forEach(({ id, symbol, name, platforms }) => {
            for (const networkName in platforms) {
              const networkId = networkNameToIdMapping[networkName];
              const address = platforms[networkName];

              if (!networkId || !address) continue;
              const uniqueId = `${networkId}_${address}_${SOURCE}`;
              if (!networkList[uniqueId]) {
                const payload = networkTokenJobUtilService.getNetworkTokenObj({
                  networkType: NETWORK_TYPE,
                  networkId,
                  name,
                  symbol: symbol.toUpperCase(),
                  address,
                  source: SOURCE,
                  sourceId: id,
                  priceSource: SOURCE,
                  priceSourceId: id,
                  isActive: true,
                  logoUrl: '',
                  // logoUrl: !Object.keys(networkList).length ? symbolMap.get(id) || '' : '',
                });
                bulkWriteRequests.push({
                  id: uniqueId,
                  ...payload,
                });
                if (!networkTokenMappingForDecimalInfo[networkId]) {
                  networkTokenMappingForDecimalInfo[networkId] = [address];
                } else {
                  networkTokenMappingForDecimalInfo[networkId].push(address);
                }
              }
            }
          });

        // Add leftout symbols through ids
        const ids = bulkWriteRequests
          .filter((bulkWriteRequest) => bulkWriteRequest.logoUrl === '')
          .map((bulkWriteRequest) => bulkWriteRequest.sourceId);
        const chunks = utils.chunk(ids, SYMBOL_RETRY_API_BATCH_SIZE);
        logger.info('Remaining Symbols and decimals all are fetched parallelly');
        const multiplePromises = await utils.handlePromiseConcurrency(2, [
          coingeckoJobAuxUtil.getLogosMapByIds(chunks),
          coingeckoJobAuxUtil.getDecimalInfoMap({
            networkTokenMappingForDecimalInfo,
            TOKEN_DECIMAL_ABI_BATCH_SIZE,
          }),
        ]);
        [symbolMap, decimalInfoMap] = multiplePromises;
        return bulkWriteRequests.filter((bulkWriteRequest) => {
          bulkWriteRequest.logoUrl === '' &&
            symbolMap.get(bulkWriteRequest.sourceId) &&
            (bulkWriteRequest.logoUrl = symbolMap.get(bulkWriteRequest.sourceId));
          !bulkWriteRequest.decimal && (bulkWriteRequest.decimal = decimalInfoMap[`${bulkWriteRequest.networkId}-${bulkWriteRequest.address}`] || 18);
          return bulkWriteRequest.logoUrl !== '';
        });
      } catch (error) {
        logger.error(`error in coingecko network sync cron job`, error);
      }
      return [];
    };

    return {
      syncCoins,
    };
  }
);
