/* eslint-disable */
const logger = require('./logger');
const { omit } = require('ramda');
const ddTracer = require('dd-trace');

module.exports = ({ config, cls }) => {
  const getMetaData = () => {
    const user = cls.getUserContext();
    const tracer = ddTracer.init();
    let span = tracer.scope().active();
    if (span == null) {
      span = tracer.startSpan('web.request');
    }
    if (span !== null && user != null) {
      span.setTag('meta.user.id', user.id);
      span.setTag('meta.user.walletAddress', user.walletAddress);
      span.setTag('requestId', cls.getRequestId());
      span.setTag('request.requestIp', cls.getRequestIp());
    }
    const metaData = {
      meta: { user },
      requestId: cls.getRequestId(),
      request: {
        resource: omit(['schema', 'isApplicationHeadersRequired'], cls.getResourceContext()),
        body: cls.getRequestBody(),
        query: cls.getRequestQuery(),
        params: cls.getRequestParams(),
        requestIp: cls.getRequestIp(),
      },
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
