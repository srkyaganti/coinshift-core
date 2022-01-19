/* eslint-disable */
const { UNAUTHORIZED } = require('http-status');
module.exports =
  ({ config, constants: { AUTHENTICATION_FAILED }, jwt, response: { Fail } }) =>
  (req, res, next) => {
    let bearerTokenHeader = req.headers.authorization;
    if (!bearerTokenHeader) {
      return res.status(UNAUTHORIZED).send(
        Fail({
          code: AUTHENTICATION_FAILED.code,
          status: AUTHENTICATION_FAILED.status,
          description: 'Please pass authorization header',
        })
      );
    }
    const bearer = bearerTokenHeader.split(' ');
    const bearerToken = bearer[1];
    try {
      const payload = jwt.verify(bearerToken, config.secretKey);
      req.user = payload;
      next();
    } catch (error) {
      return res.status(UNAUTHORIZED).send(
        Fail({
          code: AUTHENTICATION_FAILED.code,
          status: AUTHENTICATION_FAILED.status,
          description: 'Invalid authorization header',
        })
      );
    }
  };
