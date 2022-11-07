const { Router } = require('express');
const Status = require('http-status');
const container = require('src/container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
  } = container.cradle;
  const { logger, statsService, adminMiddleware, userContextMiddleware, streamPayoutService } = container.cradle;

  router.get('/', async (req, res, next) => {
    try {
      logger.info('Get stats');
      const stats = await statsService.getStats();
      res.status(Status.OK).json(Success(stats));
    } catch (e) {
      next(e);
    }
  });

  router.get('/streams', adminMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const findStreamsBy = await streamPayoutService.findStreamsByAccounts();
      res.status(Status.OK).json(Success(findStreamsBy));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
