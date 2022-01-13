const { Router } = require('express');
const Status = require('http-status');
const container = require('src/container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
  } = container.cradle;
  const { snapShotService, logger } = container.cradle;

  router.get('/', async (req, res, next) => {
    try {
      logger.info(`Create Snapshot `);
      await snapShotService.initiateSnapShot();
      res
        .status(Status.OK)
        .json(Success('Snapshot Job is running. We will notify you once done'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
