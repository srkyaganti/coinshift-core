const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router({ mergeParams: true });
  const {
    response: { Success },
    userContextMiddleware,
    authorizationMiddleware,
  } = container.cradle;
  const { userManagementService, logger, authenticateMiddleware } = container.cradle;

  router.patch('/', authenticateMiddleware, authorizationMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          id: loggedInUserId,
          organization: { id: organizationId },
        },
        body: { userId, newRole },
      } = req;
      logger.info(`Change role`);
      await userManagementService.updateRole({ loggedInUserId, userId, newRole, organizationId });
      res.status(Status.OK).json(Success('Role changed successfully'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
