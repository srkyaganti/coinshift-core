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
  const { userOrganizationService, userManagementService, logger, authenticateMiddleware } = container.cradle;

  router.get('/:organizationId', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { organizationId },
      } = req;
      logger.info(`Get all users ${organizationId}`);
      const userDetails = await userManagementService.getAllUsersByOrgId({ organizationId });
      res.status(Status.OK).json(Success(userDetails));
    } catch (e) {
      next(e);
    }
  });

  router.get('/', authenticateMiddleware, authorizationMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: { id: userId },
      } = req;
      logger.info(`Organization Details by ${userId}`);
      const orgDetails = await userOrganizationService.findAllOrganizationsByUserId(userId);
      res.status(Status.OK).json(Success(orgDetails));
    } catch (e) {
      next(e);
    }
  });

  router.post('/bulk', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: { id: userId },
        body,
      } = req;
      logger.info(`Bulk Organization creation :: ${userId} ${JSON.stringify(body)}`);
      const organizationDetails = await userOrganizationService.bulkCreate({
        userId,
        ...body,
      });
      res.status(Status.OK).json(Success(organizationDetails));
    } catch (e) {
      next(e);
    }
  });

  router.post('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: { id: userId },
        body,
      } = req;
      logger.info(`Create User Organization creation :: ${userId} ${JSON.stringify(body)}`);
      const organizationDetails = await userOrganizationService.createUserOrganization({
        userId,
        ...body,
      });
      res.status(Status.OK).json(Success(organizationDetails));
    } catch (e) {
      next(e);
    }
  });

  router.patch('/:organizationId/invitation/accept', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: { id: userId },
        params: { organizationId },
      } = req;
      logger.info(`Organization Accept invitation by ${userId} for organization ${organizationId}`);
      await userOrganizationService.acceptInvitation(userId, organizationId);
      res.status(Status.OK).json(Success('Invitation is accepted'));
    } catch (e) {
      next(e);
    }
  });

  router.patch('/:organizationId/invitation/send', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { organizationId },
        body: { invitees },
      } = req;
      logger.info(`Send Organization invitation to ${JSON.stringify(invitees)} for organization ${organizationId}`);
      await userOrganizationService.sendInvitation({ userIds: invitees, organizationId });
      res.status(Status.OK).json(Success('Invitation is accepted'));
    } catch (e) {
      next(e);
    }
  });

  router.patch('/:organizationId/join', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { organizationId },
        body: { invitees },
      } = req;
      logger.info(`Join Organization by organization ${organizationId}`);
      await userOrganizationService.sendInvitation({ userIds: invitees, organizationId });
      res.status(Status.OK).json(Success('Invitation is accepted'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
