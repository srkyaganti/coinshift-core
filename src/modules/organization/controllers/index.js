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
  const { organizationService, userManagementService, userAccountOrganizationService, logger } = container.cradle;

  router.get('/existence', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        query: { orgName },
      } = req;
      logger.info(`Check Organization exitence :: ${orgName}`);
      const organizationDetails = await organizationService.checkOrgExistence(orgName);
      res.status(Status.OK).json(Success(organizationDetails));
    } catch (e) {
      next(e);
    }
  });

  router.get('/:organizationId/accounts', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { organizationId },
        user,
      } = req;
      const accountDetails = await userAccountOrganizationService.getAccountDetails(user, organizationId);
      res.status(Status.OK).json(Success(accountDetails));
    } catch (e) {
      next(e);
    }
  });

  router.get('/users', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          organization: { id: organizationId },
        },
      } = req;
      logger.info(`Get all users ${organizationId}`);
      const userDetails = await userManagementService.getAllUsersByOrgId({ organizationId });
      res.status(Status.OK).json(Success(userDetails));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
