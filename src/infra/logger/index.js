const logger = require('./logger');

module.exports = ({ config }) => {
  const __logger = logger({ config });
  let flgSilent = false;

  return {
    info: (message) => {
      !flgSilent && __logger.log({ level: 'info', message });
    },
    debug: (message) => {
      !flgSilent && __logger.log({ level: 'debug', message });
    },
    warn: (message) => {
      !flgSilent && __logger.log({ level: 'warn', message });
    },
    error: (message, error) => {
      if (error && error instanceof Error) {
        const { stack } = error;
        !flgSilent && __logger.log({ level: 'error', message, stack });
      } else {
        if (error) {
          message += JSON.stringify(error);
        }
        !flgSilent && __logger.log({ level: 'error', message });
      }
    },
    silent: (flg) => {
      flgSilent = flg;
    },
  };
};
