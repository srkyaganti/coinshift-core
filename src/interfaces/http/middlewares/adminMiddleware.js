/* eslint-disable */
const { UNAUTHORIZED } = require('http-status');

module.exports =
  ({ config, constants: { AUTHENTICATION_FAILED }, response: { Fail } }) =>
  async (req, res, next) => {
    let adminToken = req.headers.authorization;

    if (!adminToken || adminToken !== config.adminToken) {
      return res
        .status(UNAUTHORIZED)
        .send(Fail({ code: AUTHENTICATION_FAILED.code, status: AUTHENTICATION_FAILED.status, data: 'Please pass authorization header' }));
    }

    next();
  };
