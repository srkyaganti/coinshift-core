/* eslint-disable */
const logger = require('./logger');
const { omit } = require('ramda');

module.exports = ({ config, cls }) => {
  const getMetaData = () => {
    const metaData = {
      meta: { user: cls.getUserContext() },
      requestId: cls.getRequestId(),
      resource: omit(['schema', 'isApplicationHeadersRequired'], cls.getResourceContext()),
      body: cls.getRequestBody(),
      query: cls.getRequestQuery(),
      params: cls.getRequestParams(),
      requestIp: cls.getRequestIp(),
    };
    return metaData;
  };

  const _logger = logger({ config });
  let flgSilent = false;

  return {
    info: (message) => {
      !flgSilent && _logger.log({ level: 'info', message, eventAttributes: getMetaData() });
    },
    debug: (message) => {
      !flgSilent && _logger.log({ level: 'debug', message, eventAttributes: getMetaData() });
    },
    warn: (message) => {
      !flgSilent && _logger.log({ level: 'warn', message, eventAttributes: getMetaData() });
    },
    error: (message, error) => {
      if (error && error instanceof Error) {
        const { stack } = error;
        error.message = message;
        if (error.parent) {
          error.message = error.parent;
        }
        !flgSilent && _logger.log({ level: 'error', message: error.message, ...getMetaData(), stack });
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
