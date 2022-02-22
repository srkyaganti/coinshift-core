/* eslint-disable */
const logger = require('./logger');
const { omit } = require('ramda');

module.exports = ({ config, cls }) => {
  const getMetaData = () => {
    const metaData = {
      meta: { user: cls.getUserContext() },
      requestId: cls.getRequestId(),
      resource: omit(['schema'], cls.getResourceContext()),
      body: cls.getRequestBody(),
      query: cls.getRequestQuery(),
      params: cls.getRequestParams(),
    };
    return metaData;
  };

  const _logger = logger({ config });
  let flgSilent = false;

  return {
    info: (message) => {
      !flgSilent && _logger.log({ level: 'info', message, meta: getMetaData() });
    },
    debug: (message) => {
      !flgSilent && _logger.log({ level: 'debug', message, meta: getMetaData() });
    },
    warn: (message) => {
      !flgSilent && _logger.log({ level: 'warn', message, meta: getMetaData() });
    },
    error: (message, error) => {
      if (error && error instanceof Error) {
        const { stack } = error;
        error.message = message;
        !flgSilent && _logger.log({ level: 'error', message: error.message, meta: { ...getMetaData(), stack } });
      } else {
        if (error) {
          message += JSON.stringify(error);
        }
        !flgSilent && _logger.log({ level: 'error', message, meta: getMetaData() });
      }
    },
    silent: (flg) => {
      flgSilent = flg;
    },
  };
};
