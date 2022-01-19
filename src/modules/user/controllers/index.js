const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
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

  router.post('/login', authMiddleware, async (req, res, next) => {
    try {
      const {
        user: { id },
      } = req;
      const userDetails = await userService.findUserByUserId(id);
      res.status(Status.OK).json(Success(userDetails));
    } catch (e) {
      next(e);
    }
  });

  router.post('/:userId/organizations/bulk', async (req, res, next) => {
    try {
      const { params, body } = req;
      const { userId } = params;
      logger.info(`Bulk Organization creation :: ${userId}`);
      await userOrganizationService.bulkCreate({ userId, ...body });
      res.status(Status.OK).json(Success('Bulk Creation Done'));
    } catch (e) {
      next(e);
    }
  });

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
