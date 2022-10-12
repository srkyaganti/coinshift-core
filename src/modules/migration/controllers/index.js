const { Router } = require('express');
const Status = require('http-status');
const container = require('src/container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authenticateMiddleware,
    userContextMiddleware,
  } = container.cradle;
  const { logger, v1MigrationService } = container.cradle;

  router.get('/eligible', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { user } = req;
      logger.info(`Check eligibility for migration`);
      const response = await v1MigrationService.eligibleForMigration({ user });
      res.status(Status.OK).json(Success(response));
    } catch (e) {
      next(e);
    }
  });

  router.post('/sync', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { user, body } = req;
      logger.info(`Run V1 sync job`);
      await v1MigrationService.sync({ user, ...body });
      res.status(Status.OK).json(Success('Sync job is running'));
    } catch (e) {
      next(e);
    }
  });

  router.get('/status', userContextMiddleware, async (req, res, next) => {
    try {
      const { safeAddress, networkId } = req.query;
      logger.info(`Check Migration status for safe address in v1`);
      const response = await v1MigrationService.getMigrationStatus({ safeAddress, networkId });
      res.status(Status.OK).json(Success(response));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
