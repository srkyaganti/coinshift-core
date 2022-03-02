const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authenticateMiddleware,
    userContextMiddleware,
  } = container.cradle;
  const { organisationService, userManagementService, userAccountOrganisationService, logger } = container.cradle;

  router.get('/accounts', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { user } = req;
      const accountDetails = await userAccountOrganisationService.getAccountDetails(user);
      res.status(Status.OK).json(Success(accountDetails));
    } catch (e) {
      next(e);
    }
  });

  router.get('/users', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          organisation: { id: organisationId },
        },
        query: searchParams,
      } = req;
      logger.info(`Get all users ${organisationId}`);
      const userDetails = await userManagementService.searchUsers({ organisationId, searchParams });
      res.status(Status.OK).json(Success(userDetails));
    } catch (e) {
      next(e);
    }
  });

  router.patch('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          organisation: { id: organisationId },
        },
        body,
      } = req;
      logger.info(`Update organization`);
      await organisationService.updateOrganisation({ organisationId, body });
      res.status(Status.OK).json(Success('Organisation updated successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.delete('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Delete organization`);
      await organisationService.updateOrganisation({ organisationId, body: { isActive: 0 } });
      res.status(Status.OK).json(Success('Organisation deleted successfully'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
