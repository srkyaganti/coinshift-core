const { define } = require('src/containerHelper');

const {
  source,
  BULK_INSERT_BATCH_SIZE,
  SYMBOL_RETRY_API_BATCH_SIZE,
} = require('./constants');

module.exports = define(
  'networkTokenJobService',
  ({
    networkTokenApiService,
    config,
    networkTokenService,
    utils,
    networkTokenJobUtil,
  }) => {
    const networkNameToIdMapping =
      config.networkTokens.coinGecko.networkNameToIdMapping;

    const syncCoins = async () => {
      try {
        var startDate = new Date();
        let networkList = await networkTokenJobUtil.getAllNetworkTokens();
        const allCoins = await utils.retryApi(
          'COIN GECKO GET ALL COIN',
          networkTokenApiService.getAllCoins()
        );
        console.log('Coins are getting fetched in async fashion');
        let symbolMap = {};
        if (!Object.keys(networkList).length) {
          console.log('Logos are getting fetched in async fashion');
          symbolMap = await networkTokenJobUtil.getLogosMap(allCoins.length);
        }
        let [
          bulkWriteRequests,
          networkTokenMappingForDecimalInfo,
          counter,
          decimalInfoMap,
        ] = [[], {}, 0, {}];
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
        let ids = bulkWriteRequests
          .filter((bulkWriteRequest) => bulkWriteRequest.logoUrl === '')
          .map((bulkWriteRequest) => bulkWriteRequest.sourceId);
        let chunks = networkTokenJobUtil.chunk(
          ids,
          SYMBOL_RETRY_API_BATCH_SIZE
        );
        // form decimalInfo
        // let promises = await Promise.all([getDecimalInfoMap({ networkTokenMappingForDecimalInfo,decimalInfoMap }), getLogosMapByIds(chunks)])
        console.log(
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
        let bulkWriteRequestInChunks = networkTokenJobUtil.chunk(
          bulkWriteRequests,
          BULK_INSERT_BATCH_SIZE
        );
        for (const bulkWriteRequestItem of bulkWriteRequestInChunks) {
          await networkTokenService.bulkCreateNetworkTokens(
            bulkWriteRequestItem
          );
        }
        var endDate = new Date();
        var seconds = (endDate.getTime() - startDate.getTime()) / 1000;
        console.log(
          `Total time take in seconds ${seconds} to fetch coins from coingecko and synced in db :: ${counter}`
        );
      } catch (error) {
        console.error(`error in network sync cron job ${error.message}`, error);
      }
    };

    const init = async () => {
      await syncCoins();
      console.log('Cron started to sync network tokens from coin gecko');
    };

    return {
      init,
      syncCoins,
    };
  }
);
