const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    userContextMiddleware,
    authenticateMiddleware,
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

  router.get('/verify', authenticateMiddleware, userContextMiddleware, async (req, res) => {
    const {
      user: { walletAddress: loggedInUserWalletAddress },
      query: { walletAddress },
    } = req;
    res.status(Status.OK).json(Success(loggedInUserWalletAddress === walletAddress));
  });

  return router;
};
