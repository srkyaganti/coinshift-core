/* eslint-disable */
const { UNAUTHORIZED } = require('http-status');

module.exports =
  ({
    config,
    constants: { AUTHENTICATION_FAILED, ENTITY_NOT_FOUND },
    jwt,
    userService,
    response: { Fail },
    logger,
    cls,
  }) =>
  async (req, res, next) => {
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
    let payload;
    try {
      payload = jwt.verify(bearerToken, config.secretKey);
      let id = payload?.id;
      // introduce cache logic later
      let user = await userService.findUserByUserId(id);
      if (!user) {
        return res.status(ENTITY_NOT_FOUND.status).send(
          Fail({
            code: ENTITY_NOT_FOUND.code,
            status: ENTITY_NOT_FOUND.status,
          })
        );
      }
      req.user = { id: payload.id, ...user };
      next();
    } catch (error) {
      logger.error(`Error while validating JWT token`, error);
      return res.status(UNAUTHORIZED).send(
        Fail({
          code: AUTHENTICATION_FAILED.code,
          status: AUTHENTICATION_FAILED.status,
          description: 'Invalid authorization header',
        })
      );
    }
  };
