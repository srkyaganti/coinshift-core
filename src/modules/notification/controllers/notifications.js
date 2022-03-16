const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
  } = container.cradle;
  const { userContextMiddleware, notificationService } = container.cradle;

  // router.use(userContextMiddleware);

  router.post('/test', async (req, res, next) => {
    try {
      const { notificationName, notificationType, notificationData } = req.body;
      const result = await notificationService.sendNotification(notificationName, notificationType, notificationData);
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
