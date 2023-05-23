const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authenticateMiddleware,
    authorizationMiddleware,
    userContextMiddleware,
  } = container.cradle;
  const { organisationService, organisationAccountService, userManagementService, date, userAccountOrganisationService, logger } = container.cradle;

  router.get('/accounts', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user,
        query: { accountAddresses },
      } = req;
      const accountDetails = await userAccountOrganisationService.getAccountDetails({ user, accountAddresses });
      res.status(Status.OK).json(Success(accountDetails));
    } catch (e) {
      next(e);
    }
  });

  // this API endpoint is used to unlink an account from an organisation
  router.delete('/accounts/unlink/:accountId', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { accountId },
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Unlink account payload :: ${JSON.stringify({ accountId })}`);
      await organisationAccountService.unlinkAccount({ accountId, organisationId });
      res.status(Status.OK).json(Success('Account unlinked successfully'));
    } catch (e) {
      next(e);
    }
  });
  router.get('/balance', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          id: loggedInUserId,
          organisation: { id: organisationId },
        },
        query: { accountAddresses },
      } = req;
      logger.info(`Get token balance for organisation ${organisationId}`);
      const balances = await userAccountOrganisationService.getAggregateBalanceOfOrganisation({ loggedInUserId, organisationId, accountAddresses });
      res.status(Status.OK).json(Success(balances));
    } catch (e) {
      next(e);
    }
  });
  // NFT router
  router.get('/balance/nft', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user,
        query: { accountAddresses },
      } = req;
      const {
        id: loggedInUserId,
        organisation: { id: organisationId },
      } = user;
      logger.info(`Get NFT collection balance for organisation ${organisationId}`);
      const balances = await userAccountOrganisationService.getNFTBalanceOfOrganisations({ user, loggedInUserId, organisationId, accountAddresses });
      res.status(Status.OK).json(Success(balances));
    } catch (e) {
      next(e);
    }
  });
  router.get('/direction/balance', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          organisation: { id: organisationId },
        },
        query: { startDate, endDate, accountAddresses },
      } = req;
      const startDateOfTheDay = date.startOfDay(startDate).format('YYYY-MM-DD HH:mm:ss');
      const endDateOfTheDay = date.endOfDay(endDate).format('YYYY-MM-DD HH:mm:ss');
      logger.info(`Get token balance for organisation ${organisationId}`);
      const balances = await userAccountOrganisationService.getIncomingOutGoingBalanceOfOrganisation({
        organisationId,
        startDate: startDateOfTheDay,
        endDate: endDateOfTheDay,
        accountAddresses,
      });
      res.status(Status.OK).json(Success(balances));
    } catch (e) {
      next(e);
    }
  });

  router.get('/users', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        query: searchParams,
        user: {
          organisation: { id: organisationId },
        },
      } = req;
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
      logger.info(`Update organisation`);
      const response = await organisationService.updateOrganisation({ organisationId, body });
      res.status(Status.OK).json(Success(response));
    } catch (e) {
      next(e);
    }
  });

  router.delete('/', authenticateMiddleware, authorizationMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Delete organisation :: ${JSON.stringify(organisationId)}`);
      await organisationService.updateOrganisation({
        organisationId,
        body: { actions: [{ actionBody: { isActive: false }, actionName: 'DELETE_ORG' }] },
      });
      res.status(Status.OK).json(Success('Organisation deleted successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.get('/transaction/history', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          id,
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Pull transaction history for user :: ${id} and organisation ${organisationId}`);
      await organisationService.getHistoricBalance({ organisationId });
      res.status(Status.OK).json(Success('Fetching transaction history periodically'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
