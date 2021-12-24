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
  } = container.cradle;

  router.post('/', async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`USER POST payload :: ${JSON.stringify(body)}`);
      await userService.createUser(body);
      res.status(Status.OK).json(Success('User created successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.put('/:userId', async (req, res, next) => {
    try {
      const { body, params } = req;
      const { userId } = params;
      logger.info(`USER PUT payload :: ${JSON.stringify(body)}`);
      await userService.updateUser(body, userId);
      res.status(Status.OK).json(Success('User updated successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.get('/', async (req, res, next) => {
    try {
      const { query } = req;
      const { walletAddress } = query;
      logger.info(`USER GET BY walletAddress :: ${walletAddress}`);
      const userDetails = await userService.findUserByWalletAddress(
        walletAddress
      );
      res.status(Status.OK).json(Success(userDetails));
    } catch (e) {
      next(e);
    }
  });

  router.get('/:userId', async (req, res, next) => {
    try {
      const { params } = req;
      const { userId } = params;
      logger.info(`USER GET BY userId :: ${userId}`);
      const userDetails = await userService.findUserByUserId(userId);
      res.status(Status.OK).json(Success(userDetails));
    } catch (e) {
      next(e);
    }
  });

  router.post('/:userId/activate', async (req, res, next) => {
    try {
      const { params } = req;
      const { userId } = params;
      logger.info(`Activate user :: ${userId}`);
      const userDetails = await userService.activateUserByUserId(userId);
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
