const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
  } = container.cradle;
  const { notificationConfigService, userContextMiddleware } = container.cradle;

  router.use(userContextMiddleware);

  router.post('/', async (req, res, next) => {
    try {
      const result = await notificationConfigService.createNotificationConfig(req.body);
      res.status(Status.OK).json(await Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.put('/', async (req, res, next) => {
    try {
      const result = await notificationConfigService.updateNotificationConfig(req);
      res.status(Status.OK).json(await Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const result = await notificationConfigService.deleteNotificationConfig(req.params.id);
      res.status(Status.OK).json(await Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.get('/', async (req, res, next) => {
    try {
      const result = await notificationConfigService.getAll();
      res.status(Status.OK).json(await Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.get('/searchNotification', async (req, res, next) => {
    try {
      const result = await notificationConfigService.searchNotification(req.query);
      res.status(Status.OK).json(await Success(result));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
