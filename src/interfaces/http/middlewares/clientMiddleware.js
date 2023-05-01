/* eslint-disable */
const { UNAUTHORIZED } = require('http-status');

module.exports =
  ({ config, constants: { AUTHENTICATION_FAILED }, response: { Fail } }) =>
  async (req, res, next) => {
    const headerClientKey = req.headers['x-client-id'];
    const headerClientSecret = req.headers['x-client-secret'];
    const validClientKeys = config.clientKeys || [];
    const validClientSecrets = config.clientSecrets || [];

    if (!headerClientKey || !headerClientSecret || !validClientKeys.includes(headerClientKey) || !validClientSecrets.includes(headerClientSecret)) {
      return res
        .status(UNAUTHORIZED)
        .send(Fail({ code: AUTHENTICATION_FAILED.code, status: AUTHENTICATION_FAILED.status, data: 'Please pass client authorization headers' }));
    }

    next();
  };
