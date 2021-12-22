const { define } = require("../../../containerHelper");

module.exports = define("cronService", ({ config, logger }) => {

  const init = async () => {
    // import all crons here.
    if(config.isCronEnabled && config.isCronEnabled === 'true') {
        logger.info('Cron started')
    }
  }

  return {
    init
  };
});
