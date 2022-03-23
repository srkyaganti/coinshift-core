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

  router.get('/:accountId/transactions', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { accountId },
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Transaction listing by:: ${accountId} and ${organisationId}`);
      const details = await userAccountOrganisationService.getTransactionByAccountIdWithFilters({ accountId, organisationId });
      res.status(Status.CREATED).json(Success(details));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
