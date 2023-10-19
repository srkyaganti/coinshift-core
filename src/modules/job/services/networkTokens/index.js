const { define } = require('src/containerHelper');
const _ = require('lodash');

module.exports = define(
  'networkTokenJobService',
  ({
    web3,
    config,
    coingeckoJobAuxService,
    coinGeckoApiIntegrationService,
    networkTokenJobAuxDef,
    logger,
    networkTokenRepository,
    networkTokenDecimalAbiService,
  }) => {
    const { networkNameToIdMapping } = config.networkTokens.coinGecko;
    const supportedPlatforms = Object.keys(networkNameToIdMapping);

    const initTopCoins = async () => {
      await coingeckoJobAuxService.syncMostUsedCoins();
      logger.info(`Most used coins are set to active`);
    };

    const getAllTokens = async () => {
      const coinGeckoResponse = await coinGeckoApiIntegrationService.getAllCoins();

      return coinGeckoResponse
        .map(({ id, symbol, name, platforms = {} }) => {
          const platformKeys = Object.keys(platforms).filter((platform) => supportedPlatforms.includes(platform));

          if (platformKeys.length === 0) {
            return [];
          }

          return platformKeys
            .map((platform) => {
              let address;
              try {
                address = web3.toCheckSum(platforms[platform]);
              } catch (error) {
                logger.error(`error in checksum address ${address}`, error);
              }

              if (!address) {
                return null;
              }

              const networkId = networkNameToIdMapping[platform];

              return {
                networkType: 'EVM',
                networkId,
                name,
                symbol: symbol.toUpperCase(),
                address,
                source: 'COIN_GECKO',
                sourceId: id,
                priceSource: 'COIN_GECKO',
                priceSourceId: id,
                isActive: false,
                logoUrl: '',
              };
            })
            .filter((e) => e !== null);
        })
        .flat();
    };

    const enrichWithDecimals = async (tokens) => {
      const networkGroupedTokens = _.groupBy(tokens, 'networkId');
      const networkIds = Object.keys(networkGroupedTokens);
      const promises = networkIds.map((networkId) => {
        const networkTokens = networkGroupedTokens[networkId];
        const tokenAddresses = networkTokens.map(({ address }) => address);
        return networkTokenDecimalAbiService.getTokenDecimals(networkId, tokenAddresses);
      });

      const responses = (await Promise.all(promises)).reduce((acc, response) => ({ ...acc, ...response }), {});

      tokens.forEach((token) => {
        const { address, networkId } = token;
        token.decimal = responses[`${networkId}-${address}`] ?? 18;
      });
    };

    const enrichWithLogos = async (tokens) => {
      const coinGeckoIds = _.uniq(tokens.map(({ sourceId }) => sourceId));
      const logos = await coinGeckoApiIntegrationService.getAllLogos(coinGeckoIds);
      tokens.forEach((token) => {
        const logo = logos[token.sourceId];
        if (logo) {
          token.logoUrl = logo;
        }
      });
    };

    const init = async () => {
      for (const networkTokenDef of networkTokenJobAuxDef.auxConfig) {
        try {
          if (!networkTokenDef.isActive) {
            return;
          }

          const tokens = await getAllTokens();

          // update logo url
          await enrichWithLogos(tokens);

          // update decimals
          await enrichWithDecimals(tokens);

          await networkTokenRepository.bulkUpsert(tokens);

          await initTopCoins();
        } catch (error) {
          logger.error(`error in auxiliary jobName ${networkTokenDef.jobAuxName}`, error);
        }
      }
    };

    return { init, initTopCoins };
  }
);
