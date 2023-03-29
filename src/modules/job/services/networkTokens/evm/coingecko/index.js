const { define } = require('src/containerHelper');

module.exports = define(
  'coingeckoJobAuxService',
  ({ config, utils, web3, coingeckoJobAuxUtil, networkTokenJobUtilService, networkTokenService, logger, coinGeckoApiIntegrationService }) => {
    const { networkNameToIdMapping } = config.networkTokens.coinGecko;

    const syncCoins = async (constants) => {
      const [bulkWriteRequests, networkTokenMappingForDecimalInfo, ids] = [[], {}, []];
      try {
        const { SOURCE, NETWORK_TYPE, SYMBOL_RETRY_API_BATCH_SIZE } = constants;
        const allTokensPromises = await Promise.all([coingeckoJobAuxUtil.getAllNetworkTokens(), coinGeckoApiIntegrationService.getAllCoins()]);
        const [networkList, allCoins] = allTokensPromises;
        logger.info(`${allCoins.length} coins fetched successfully of length`);
        allCoins
          .filter((e) => Object.keys(e.platforms).length)
          .forEach(({ id, symbol, name, platforms }) => {
            for (const networkName in platforms) {
              const networkId = networkNameToIdMapping[networkName];
              let address = platforms[networkName]?.trim();
              address = web3.toCheckSum(address);
              if (!networkId || !address) continue;
              const uniqueId = `${networkId}_${address}`;
              const dbToken = networkList[uniqueId];
              if (!dbToken) {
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
                  isActive: false,
                  logoUrl: '',
                });

                ids.push(payload.sourceId);
                bulkWriteRequests.push(payload);

                if (!networkTokenMappingForDecimalInfo[networkId]) {
                  networkTokenMappingForDecimalInfo[networkId] = [];
                }
                networkTokenMappingForDecimalInfo[networkId].push(address);
              } else if (!dbToken.source || !dbToken.sourceId || !dbToken.priceSource || !dbToken.priceSourceId) {
                const payload = networkTokenJobUtilService.getNetworkTokenObj({
                  ...dbToken.get({ plain: true }),
                  source: SOURCE,
                  sourceId: id,
                  priceSource: SOURCE,
                  priceSourceId: id,
                });

                ids.push(payload.sourceId);
                bulkWriteRequests.push(payload);

                if (!networkTokenMappingForDecimalInfo[networkId]) {
                  networkTokenMappingForDecimalInfo[networkId] = [];
                }
                networkTokenMappingForDecimalInfo[networkId].push(address);
              }
            }
          });

        const chunks = utils.chunk(ids, SYMBOL_RETRY_API_BATCH_SIZE);
        logger.info('Remaining Symbols and decimals all are fetched parallelly');
        const multiplePromises = await Promise.all([
          coingeckoJobAuxUtil.getLogosMapByIds(chunks),
          coingeckoJobAuxUtil.getDecimalInfoMap({ networkTokenMappingForDecimalInfo }),
        ]).catch((err) => {
          throw err;
        });
        const [symbolMap, decimalInfoMap] = multiplePromises;
        return bulkWriteRequests.filter((bulkWriteRequest) => {
          symbolMap.get(bulkWriteRequest.sourceId) && (bulkWriteRequest.logoUrl = symbolMap.get(bulkWriteRequest.sourceId));
          bulkWriteRequest.decimal = decimalInfoMap[`${bulkWriteRequest.networkId}-${bulkWriteRequest.address}`] || 18;
          return bulkWriteRequest.logoUrl !== '';
        });
      } catch (error) {
        logger.error(`error in coingecko network sync cron job`, error);
      }
      return [];
    };

    const syncMostUsedCoins = async () => {
      const SOURCE = 'COIN_GECKO';
      const promises = [];
      const TOTAL_BATCH = 4;
      const tokenPromises = [];
      for (let batch = 1; batch <= TOTAL_BATCH; batch++) {
        tokenPromises.push(coinGeckoApiIntegrationService.getMostUsedCoins({ page: batch }));
      }
      const tokenResolvedPromises = await Promise.allSettled(tokenPromises);
      const tokenSourceIds = [];
      tokenResolvedPromises
        .filter((tokenResolvedPromise) => tokenResolvedPromise.status === 'fulfilled')
        .forEach(
          ({ value: tokenResolvedPromise }) =>
            tokenResolvedPromise &&
            tokenResolvedPromise.forEach((token) => {
              tokenSourceIds.push(token.id);
            })
        );
      const filteredTokens = [];
      const allTokens = await networkTokenService.findAllByFilters({ sourceId: tokenSourceIds, source: SOURCE });
      for (const allToken of allTokens) {
        const tokenPlainObj = allToken.get({ plain: true });
        if (tokenPlainObj.networkType) {
          // Lalit told to do this hack
          if (!['RGT', 'POSI', 'UBSN'].includes(tokenPlainObj.symbol)) {
            tokenPlainObj.isActive = true;
            promises.push(networkTokenService.cacheToken(tokenPlainObj));
            filteredTokens.push(tokenPlainObj);
          }
        }
      }
      const allTokensInChunks = utils.chunk(filteredTokens, 20);
      for (const allTokensItems of allTokensInChunks) {
        await networkTokenService.activateNetworkTokens(allTokensItems);
      }
      await Promise.all(promises);
    };

    return { syncCoins, syncMostUsedCoins };
  }
);
