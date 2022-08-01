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
            const bulkWriteRequestInChunks = utils.chunk(networkTokens, constants.BULK_INSERT_BATCH_SIZE);
            for (const bulkWriteRequestItem of bulkWriteRequestInChunks) {
              await networkTokenService.bulkCreateNetworkTokens(bulkWriteRequestItem);
            }
            const endDate = new Date();
            const seconds = (endDate.getTime() - startDate.getTime()) / 1000;
            logger.info(`Total time took ${seconds} seconds to fetch coins from coingecko and synced in db :: ${networkTokens.length}`);
          } else {
            logger.info(`No tokens found :: ${networkTokens.length}`);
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
