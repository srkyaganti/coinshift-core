const { define } = require('src/containerHelper');

module.exports = define(
  'coingeckoJobAuxService',
  ({
    config,
    utils,
    coingeckoJobAuxUtil,
    networkTokenJobUtilService,
    logger,
    coinGeckoApiIntegrationService,
  }) => {
    const { networkNameToIdMapping } = config.networkTokens.coinGecko;

    const syncCoins = async (constants) => {
      const [bulkWriteRequests, networkTokenMappingForDecimalInfo] = [[], {}];
      try {
        const {
          SOURCE,
          NETWORK_TYPE,
          SYMBOL_RETRY_API_BATCH_SIZE,
          TOKEN_DECIMAL_ABI_BATCH_SIZE,
        } = constants;
        let decimalInfoMap = {};
        const allTokensPromises = await utils.handlePromiseConcurrency(2, [
          coingeckoJobAuxUtil.getAllNetworkTokens(),
          utils.retryApi(
            'COIN GECKO GET ALL COIN',
            coinGeckoApiIntegrationService.getAllCoins()
          ),
        ]);
        const [networkList, allCoins] = allTokensPromises;
        logger.info('Coins are getting fetched in async fashion');
        let symbolMap = {};
        if (!Object.keys(networkList).length) {
          logger.info('Logos are getting fetched in async fashion');
          symbolMap = await coingeckoJobAuxUtil.getLogosMap(allCoins.length);
        }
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
                  logoUrl: !Object.keys(networkList).length
                    ? symbolMap.get(id) || ''
                    : '',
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
        logger.info(
          'Remaining Symbols and decimals all are fetched parallelly'
        );
        const multiplePromises = await utils.handlePromiseConcurrency(2, [
          coingeckoJobAuxUtil.getLogosMapByIds(chunks),
          coingeckoJobAuxUtil.getDecimalInfoMap({
            networkTokenMappingForDecimalInfo,
            decimalInfoMap,
            TOKEN_DECIMAL_ABI_BATCH_SIZE,
          }),
        ]);
        [symbolMap, decimalInfoMap] = multiplePromises;
        for (const bulkWriteRequest of bulkWriteRequests) {
          bulkWriteRequest.logoUrl === '' &&
            (bulkWriteRequest.logoUrl = symbolMap.get(
              bulkWriteRequest.sourceId
            ));
          !bulkWriteRequest.decimal &&
            (bulkWriteRequest.decimal =
              decimalInfoMap[
                `${bulkWriteRequest.networkId}-${bulkWriteRequest.address}`
              ] || 18);
        }
      } catch (error) {
        logger.error(`error in coingecko network sync cron job`, error);
      }
      return bulkWriteRequests;
    };

    return {
      syncCoins,
    };
  }
);
