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

  const { authenticateMiddleware, userContextMiddleware, notificationLogService, entityTaggingService } = container.cradle;

  // router.use(userContextMiddleware);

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

  router.put('/:notificationId/read', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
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

  router.put('/mark-all-as-read', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          id: loggedInUserId,
          organisation: { id: organisationId },
        },
      } = req;
      await notificationLogService.markAllNotificationsAsReadByUserIdOrgId(loggedInUserId, organisationId);
      res.status(Status.OK).json(Success('All notifications are marked as read'));
    } catch (e) {
      next(e);
    }
  });

  router.post('/test/test', async (req, res, next) => {
    try {
      const result = await entityTaggingService.addResourceTaggingByIds('123', 'TRANSACTIONs', [
        'd068f44f-8e8e-4fca-bbb8-52dfd728a2b7',
        'f65197c5-aecc-4bd1-950f-3cd3425b50a6',
      ]);
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
