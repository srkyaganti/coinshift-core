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

  router.get('/existence', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        query: { orgName },
      } = req;
      logger.info(`Check Organization exitence :: ${orgName}`);
      const organisationDetails = await organisationService.checkOrgExistence(orgName);
      res.status(Status.OK).json(Success(organisationDetails));
    } catch (e) {
      next(e);
    }
  });

  router.get('/:organisationId/accounts', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { organisationId },
        user,
      } = req;
      const accountDetails = await userAccountOrganisationService.getAccountDetails(user, organisationId);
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
      } = req;
      logger.info(`Get all users ${organisationId}`);
      const userDetails = await userManagementService.getAllUsersByOrgId({ organisationId });
      res.status(Status.OK).json(Success(userDetails));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
