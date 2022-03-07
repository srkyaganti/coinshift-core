const { Router } = require('express');
const Status = require('http-status');
const { UNAUTHORIZED } = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success, Fail },
    constants: { AUTHENTICATION_FAILED, ENTITY_NOT_FOUND },
    jwt,
    config,
    userContextMiddleware,
  } = container.cradle;
  const { userService, userVerificationService, logger } = container.cradle;

  router.post('/register', userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`USER POST payload :: ${JSON.stringify(body)}`);
      const token = await userService.createUser(body);
      res.status(Status.CREATED).json(Success(token));
    } catch (e) {
      next(e);
    }
  });

  router.post('/login', userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`USER POST payload :: ${JSON.stringify(body)}`);
      const token = await userService.login(body);
      res.status(Status.CREATED).json(Success(token));
    } catch (e) {
      next(e);
    }
  });

  router.get('/generate/signin-key', userContextMiddleware, async (req, res, next) => {
    try {
      logger.info(`Get Unique Message`);
      const payload = await userVerificationService.generateRandomStringForVerification();
      res.status(Status.OK).json(Success(payload));
    } catch (e) {
      next(e);
    }
  });

  router.get('/verify', userContextMiddleware, async (req, res, next) => {
    try {
      const {
        query: { walletAddress },
      } = req;
      const bearerTokenHeader = req.headers.authorization;
      if (!bearerTokenHeader) {
        res.status(Status.OK).json(Success(false));
      }
      const result = await userService.verifyToken({ bearerTokenHeader, walletAddress });
      res.status(Status.OK).json(Success(result));
    } catch (error) {
      next(error);
    }
  });

  return router;
};
