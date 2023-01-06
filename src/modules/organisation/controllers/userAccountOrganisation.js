const { Router } = require('express');
const Status = require('http-status');
const container = require('src/container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authenticateMiddleware,
    userContextMiddleware,
  } = container.cradle;
  const { userAccountOrganisationService, logger } = container.cradle;

  router.post('/import', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: {
          id: userId,
          walletAddress,
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Import account payload :: ${JSON.stringify(body)}`);
      await userAccountOrganisationService.importSafe({ body, userId, walletAddress, organisationId });
      res.status(Status.CREATED).json(Success('Accounts imported successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.post('/import-invite', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: {
          id: userId,
          walletAddress,
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Import account payload :: ${JSON.stringify(body)}`);
      await userAccountOrganisationService.importAccountsAndInviteMembers({ body, userId, walletAddress, organisationId });
      res.status(Status.CREATED).json(Success('Accounts imported successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.post('/calldata', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: {
          id: userId,
          walletAddress,
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Create account payload :: ${JSON.stringify(body)}`);
      const callData = await userAccountOrganisationService.createCallData({ body, userId, walletAddress, organisationId });
      res.status(Status.CREATED).json(Success(callData));
    } catch (e) {
      next(e);
    }
  });

  router.post('/calldata-new', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: {
          id: userId,
          walletAddress,
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Create account payload :: ${JSON.stringify(body)}`);
      const callData = await userAccountOrganisationService.createNewCallData({ body, userId, walletAddress, organisationId });
      res.status(Status.CREATED).json(Success(callData));
    } catch (e) {
      next(e);
    }
  });

  router.get('/transactions', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        query: filters,
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Transaction listing for ${organisationId}`);
      filters.organisationId = organisationId;
      const details = await userAccountOrganisationService.getTransactionByAccountIdWithFilters({ ...filters, organisationId });
      res.status(Status.CREATED).json(Success(details));
    } catch (e) {
      next(e);
    }
  });

  router.get('/streams', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        query: filters,
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Stream listing for ${organisationId}`);
      filters.organisationId = organisationId;
      const details = await userAccountOrganisationService.getStreamsByOrgIdWithFilters({ ...filters, organisationId });
      res.status(Status.CREATED).json(Success(details));
    } catch (e) {
      next(e);
    }
  });

  router.get('/nudge', userContextMiddleware, async (req, res, next) => {
    try {
      const { query: filters } = req;
      logger.info(`Nudge user for ${filters}`);
      const details = await userAccountOrganisationService.nudgeUser(filters);
      res.status(Status.OK).json(Success(details));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
