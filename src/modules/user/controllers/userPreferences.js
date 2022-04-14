const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router({ mergeParams: true });
  const {
    response: { Success },
    userContextMiddleware,
  } = container.cradle;
  const { userPreferencesService, logger, authenticateMiddleware } = container.cradle;

  router.post('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: { id: loggedInUserId },
        body: { preferences },
      } = req;
      logger.info(`Create user preference`);
      await userPreferencesService.createUserPreference({ userId: loggedInUserId, preferences });
      res.status(Status.OK).json(Success('User Preference created successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.get('/', async (req, res, next) => {
    try {
      const {
        user: { id: loggedInUserId },
      } = req;
      logger.info(`Get user preference`);
      const userPreference = await userPreferencesService.getUserPreference(loggedInUserId);
      res.status(Status.OK).json(Success(userPreference));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
