const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
  } = container.cradle;
  const { labelsService, logger } = container.cradle;

  router.post('/', async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(
        `Requesting people creation for payload: ${JSON.stringify(body)}`
      );
      await labelsService.create(body);
      res.sendStatus(Status.CREATED);
    } catch (e) {
      next(e);
    }
  });

  router.put('/', async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(
        `Requesting people updation for payload: ${JSON.stringify(body)}`
      );
      await labelsService.update(body);
      res.sendStatus(Status.NO_CONTENT);
    } catch (e) {
      next(e);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      logger.info(`Requesting person with id: ${id}`);
      const label = await labelsService.getById({ id });
      res.status(Status.OK).json(Success(label));
    } catch (e) {
      next(e);
    }
  });

  router.get('/', async (req, res, next) => {
    try {
      const { organizationId, accountId, limit = 100, offset = 0 } = req.query;
      logger.info(
        `Requesting people for organizationId: ${organizationId}, accountId: ${accountId}, limit: ${limit}, offset: ${offset}`
      );
      const labels = await labelsService.get({
        organizationId,
        accountId,
        limit,
        offset,
      });
      res.status(Status.OK).json(Success(labels));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
