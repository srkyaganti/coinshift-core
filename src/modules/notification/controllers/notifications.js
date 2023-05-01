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

  const { authenticateMiddleware, notificationService, userContextMiddleware, clientMiddleware, notificationLogService } = container.cradle;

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
      await notificationLogService.updateNotificationLogById({ status: NOTIFICATION_STATUS.READ }, notificationLogId);
      res.status(Status.OK).json(Success('Notification marked as read successfully'));
    } catch (e) {
      next(e);
    }
  });

  // Temporary API for client services to publish Notifications to the existing system
  router.post('/publish', clientMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      const { eventName, notificationBody } = body;
      await notificationService.publishNotification(eventName, notificationBody);
      res.status(Status.OK).json(Success('Notification published successfully'));
    } catch (error) {
      next(error);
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

  return router;
};
