const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authenticateMiddleware,
    userContextMiddleware,
  } = container.cradle;
  const { userService, userManagementService, userVerificationService, logger } = container.cradle;

  router.post('/register', async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`USER POST payload :: ${JSON.stringify(body)}`);
      const token = await userService.createUser(body);
      res.status(Status.OK).json(Success(token));
    } catch (e) {
      next(e);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`USER POST payload :: ${JSON.stringify(body)}`);
      const token = await userService.login(body);
      res.status(Status.OK).json(Success(token));
    } catch (e) {
      next(e);
    }
  });

  router.get('/generate/signin-key', async (req, res, next) => {
    try {
      logger.info(`Get Unique Message`);
      const payload = userVerificationService.generateRandomStringForVerification();
      res.status(Status.OK).json(Success(payload));
    } catch (e) {
      next(e);
    }
  });

  router.get('/:organizationId', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { organizationId },
      } = req;
      logger.info(`Get all users ${organizationId}`);
      const userDetails = await userManagementService.getAllUsersByOrgId({ organizationId });
      res.status(Status.OK).json(Success(userDetails));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
