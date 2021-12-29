const { define } = require('src/containerHelper');

const {
  source,
  networkType,
  BULK_INSERT_BATCH_SIZE,
  SYMBOL_RETRY_API_BATCH_SIZE,
} = require('./constants');

module.exports = define(
  'networkTokenJobService',
  ({
    config,
    networkTokenService,
    utils,
    networkTokenJobUtil,
    logger,
    coinGeckoApiIntegrationService,
  }) => {
    const { networkNameToIdMapping } = config.networkTokens.coinGecko;

    const init = async () => {
      try {
        const startDate = new Date();
        const networkList = await networkTokenJobUtil.getAllNetworkTokens();
        const allCoins = await utils.retryApi(
          'COIN GECKO GET ALL COIN',
          coinGeckoApiIntegrationService.getAllCoins()
        );
        logger.info('Coins are getting fetched in async fashion');
        let symbolMap = {};
        if (!Object.keys(networkList).length) {
          logger.info('Logos are getting fetched in async fashion');
          symbolMap = await networkTokenJobUtil.getLogosMap(allCoins.length);
        }
        let [counter, decimalInfoMap] = [0, {}];
        const [bulkWriteRequests, networkTokenMappingForDecimalInfo] = [[], {}];
        allCoins
          .filter((e) => Object.keys(e.platforms).length)
          .forEach(({ id, symbol, name, platforms }) => {
            for (const networkName in platforms) {
              const networkId = networkNameToIdMapping[networkName];
              const address = platforms[networkName];

              if (!networkId || !address) continue;
              counter++;
              const uniqueId = `${networkId}_${address}_${source}`;
              if (!networkList[uniqueId]) {
                const payload = {
                  networkType,
                  networkId,
                  name,
                  symbol: symbol.toUpperCase(),
                  address,
                  source,
                  sourceId: id,
                  isActive: 1,
                  logoUrl: !Object.keys(networkList).length
                    ? symbolMap.get(id) || ''
                    : '',
                };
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
        // form decimalInfo
        // let promises = await Promise.all([getDecimalInfoMap({ networkTokenMappingForDecimalInfo,decimalInfoMap }), getLogosMapByIds(chunks)])
        logger.info(
          'Remaining Symbols and decimals all are fetched parallelly'
        );
        symbolMap = await networkTokenJobUtil.getLogosMapByIds(chunks);
        decimalInfoMap = await networkTokenJobUtil.getDecimalInfoMap({
          networkTokenMappingForDecimalInfo,
          decimalInfoMap,
        });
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
        // add in chunk
        const bulkWriteRequestInChunks = utils.chunk(
          bulkWriteRequests,
          BULK_INSERT_BATCH_SIZE
        );
        for (const bulkWriteRequestItem of bulkWriteRequestInChunks) {
          await networkTokenService.bulkCreateNetworkTokens(
            bulkWriteRequestItem
          );
        }
        const endDate = new Date();
        const seconds = (endDate.getTime() - startDate.getTime()) / 1000;
        logger.info(
          `Total time take in seconds ${seconds} to fetch coins from coingecko and synced in db :: ${counter}`
        );
      } catch (error) {
        logger.error(`error in network sync cron job ${error.message}`, error);
      }
    };

    return {
      init,
    };
  }
);
