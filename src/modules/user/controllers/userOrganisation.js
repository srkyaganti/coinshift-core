const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router({ mergeParams: true });
  const {
    response: { Success },
    userContextMiddleware,
  } = container.cradle;
  const { userOrganisationService, logger, authenticateMiddleware } = container.cradle;

  router.get('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: { id: userId },
      } = req;
      logger.info(`Organization Details by ${userId}`);
      const orgDetails = await userOrganisationService.findAllOrganizationsByUserId(userId);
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
      const organisationDetails = await userOrganisationService.bulkCreate({
        userId,
        ...body,
      });
      res.status(Status.CREATED).json(Success(organisationDetails));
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
      const organisationDetails = await userOrganisationService.createUserOrganization({
        userId,
        ...body,
      });
      res.status(Status.CREATED).json(Success(organisationDetails));
    } catch (e) {
      next(e);
    }
  });

  router.patch('/:organisationId/invitation/accept', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: { id: userId },
        params: { organisationId },
      } = req;
      logger.info(`Organization Accept invitation by ${userId} for organisation ${organisationId}`);
      await userOrganisationService.acceptInvitation(userId, organisationId);
      res.status(Status.OK).json(Success('Invitation is accepted'));
    } catch (e) {
      next(e);
    }
  });

  router.patch('/:organisationId/invitation/send', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { organisationId },
        body: { invitees },
      } = req;
      logger.info(`Send Organization invitation to ${JSON.stringify(invitees)} for organisation ${organisationId}`);
      await userOrganisationService.sendInvitation({ userIds: invitees, organisationId });
      res.status(Status.OK).json(Success('Invitation is accepted'));
    } catch (e) {
      next(e);
    }
  });

  router.patch('/:organisationId/token', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user,
        params: { organisationId },
      } = req;
      logger.info(`Get Token after selecting organisation ${organisationId}`);
      const token = await userOrganisationService.generateToken({ user, organisationId });
      res.status(Status.OK).json(Success(token));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
