const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    constants: {
      notifications: { NOTIFICATION_STATUS },
    },
  } = container.cradle;
  const { authenticateMiddleware, userContextMiddleware, notificationService, notificationLogService } = container.cradle;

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

  router.get('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          id: loggedInUserId,
          organisation: { id: organisationId },
        },
        query: { notificationType, renderType },
      } = req;
      const result = await notificationLogService.getNotificationLogsUserIdOrgId({ loggedInUserId, organisationId, notificationType, renderType });
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.put('/:notificationId/read', async (req, res, next) => {
    try {
      const {
        params: { notificationId: notificationLogId },
      } = req;
      const result = await notificationLogService.updateNotificationLogById({ status: NOTIFICATION_STATUS.READ }, notificationLogId);
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
