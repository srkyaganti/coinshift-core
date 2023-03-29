const { define } = require('src/containerHelper');

module.exports = define('networkTokenJobService', ({ coingeckoJobAuxService, networkTokenJobAuxDef, logger, networkTokenService, utils }) => {
  const initTopCoins = async () => {
    await coingeckoJobAuxService.syncMostUsedCoins();
    logger.info(`Most used coins are set to active`);
  };

  const init = async () => {
    for (const networkTokenDef of networkTokenJobAuxDef.auxConfig) {
      try {
        if (networkTokenDef.isActive) {
          const startDate = new Date();
          logger.info(`Auxiliary job running ${networkTokenDef.jobAuxName}`);
          const constants = {
            ...networkTokenJobAuxDef.globalConfig,
            ...networkTokenDef.config,
          };
          const networkTokens = await networkTokenDef.fn(constants);
          if (networkTokens.length) {
            // coingecko started returning very long string values as image url
            // this is breaking the db schema and causing the job to fail
            // so we are processing one by one and ignore the ones that are not valid
            // this is a temporary fix and we should remove this once we have our own image url
            for (const token of networkTokens) {
              try {
                await networkTokenService.bulkUpsertNetworkTokens([token]);
              } catch (e) {
                logger.error(`error in bulk upserting network tokens for payload:: ${JSON.stringify(token)}`, e);
              }
            }
            const endDate = new Date();
            const seconds = (endDate.getTime() - startDate.getTime()) / 1000;
            logger.info(`Total time took ${seconds} seconds to fetch coins from coingecko and synced in db :: ${networkTokens.length}`);
          }
          await initTopCoins();
        }
      } catch (error) {
        logger.error(`error in auxiliary jobName ${networkTokenDef.jobAuxName}`, error);
      }
    }
  };

  return { init, initTopCoins };
});
