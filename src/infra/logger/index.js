/* eslint-disable */
const logger = require('./logger');

module.exports = ({ config, cls }) => {
  const getMetaData = () => {
    const metaData = {
      user: cls.getUserContext(),
      requestId: cls.getRequestId(),
      resource: cls.getResourceContext(),
      body: cls.getRequestBody(),
      query: cls.getRequestQuery(),
    };
    return metaData;
  };

  const _logger = logger({ config });
  let flgSilent = false;

  return {
    info: (message) => {
      !flgSilent && _logger.log({ level: 'info', message, ...getMetaData() });
    },
    debug: (message) => {
      !flgSilent && _logger.log({ level: 'debug', message, ...getMetaData() });
    },
    warn: (message) => {
      !flgSilent && _logger.log({ level: 'warn', message, ...getMetaData() });
    },
    error: (message, error) => {
      if (error && error instanceof Error) {
        const { stack } = error;
        if (error.name === 'SequelizeUniqueConstraintError') {
          message = JSON.stringify({
            message: error.message,
            code: error.errors[0].type.split(' ').join('_'),
          });
        }
        !flgSilent && _logger.log({ level: 'error', message, ...getMetaData(), stack });
      } else {
        if (error) {
          message += JSON.stringify(error);
        }
        !flgSilent && _logger.log({ level: 'error', message, ...getMetaData() });
      }
    },
    silent: (flg) => {
      flgSilent = flg;
    },
  };
};
