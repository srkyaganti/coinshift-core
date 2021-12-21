const { define } = require("../../../containerHelper");

module.exports = define("cronService", ({ config, logger }) => {

  const init = async () => {
    // import all crons here.
    if(config.is_cron_enabled && config.is_cron_enabled === 'true') {
        logger.info('Cron started')
    }
  }

  return {
    init
  };
});
