const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
  } = container.cradle;

  const { notificationLogsService, authenticateMiddleware, userContextMiddleware } = container.cradle;

  router.put('/:notificationLogId', async (req, res, next) => {
    try {
      const {
        params: { notificationLogId },
        body: updatedNotificationLogData,
        user: loggedInUser,
      } = req;
      const result = await notificationLogsService.updateNotificationLogById(updatedNotificationLogData, notificationLogId);
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.get('/view', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          id: loggedInUserId,
          organisation: { id: organisationId },
        },
      } = req;
      const result = await notificationLogsService.getNotificationLogsUserIdOrgId(loggedInUserId, organisationId);
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
