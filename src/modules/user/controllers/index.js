const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    userContextMiddleware,
  } = container.cradle;
  const {
    userService,
    userOrganizationService,
    userVerificationService,
    logger,
    authMiddleware,
  } = container.cradle;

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

  router.get(
    '/organizations',
    authMiddleware,
    userContextMiddleware,
    async (req, res, next) => {
      try {
        const {
          user: { id: userId },
        } = req;
        logger.info(`Organization Details by ${userId}`);
        const orgDetails =
          await userOrganizationService.findAllOrganizationsByUserId(userId);
        res.status(Status.OK).json(Success(orgDetails));
      } catch (e) {
        next(e);
      }
    }
  );

  router.post(
    '/organizations/bulk',
    authMiddleware,
    userContextMiddleware,
    async (req, res, next) => {
      try {
        const {
          user: { id: userId },
          body,
        } = req;
        logger.info(
          `Bulk Organization creation :: ${userId} ${JSON.stringify(body)}`
        );
        const organizationDetails = await userOrganizationService.bulkCreate({
          userId,
          ...body,
        });
        res.status(Status.OK).json(Success(organizationDetails));
      } catch (e) {
        next(e);
      }
    }
  );

  router.get('/generate/signin-key', async (req, res, next) => {
    try {
      logger.info(`Get Unique Message`);
      const payload =
        userVerificationService.generateRandomStringForVerification();
      res.status(Status.OK).json(Success(payload));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
