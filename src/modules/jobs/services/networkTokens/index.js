const { define } = require('src/containerHelper');

module.exports = define(
  'networkTokenJobService',
  ({ networkTokenJobAuxDef, logger }) => {
    const init = async () => {
      for (const networkTokenDef of networkTokenJobAuxDef.auxConfig) {
        logger.info(`Auxiliary job running ${networkTokenDef.jobAuxName}`);
        const constants = {
          ...networkTokenJobAuxDef,
          ...networkTokenJobAuxDef.config,
        };
        await networkTokenDef.fn(constants);
      }
    };

    return {
      init,
    };
  }
);
