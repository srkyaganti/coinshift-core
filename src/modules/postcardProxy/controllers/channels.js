const { Router } = require('express');

const Status = require('http-status');
const container = require('src/container');

module.exports = () => {
  const router = Router();
  // noinspection JSUnusedLocalSymbols
  const {
    response: { Success },
    logger,
    postCardApiGateway,
    userContextMiddleware,
    authenticateMiddleware,
    postcardInAppSQSClient,
  } = container.cradle;

  router.get('/organisation', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    const {
      user: {
        organisation: { id: organisationId },
      },
    } = req;
    try {
      logger.info(`Retrieving org level channels from postcard service`);
      const orgChannels = await postCardApiGateway.retrieveOrgChannels(organisationId);
      res.status(Status.OK).json(Success(orgChannels));
    } catch (e) {
      next(e);
    }
  });

  router.get('/accounts', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    const {
      user: {
        organisation: { id: organisationId },
      },
    } = req;
    try {
      logger.info(`Retrieving account level channels from postcard service`);
      const orgAccountsChannels = await postCardApiGateway.retrieveOrgAccountsChannels(organisationId);
      res.status(Status.OK).json(Success(orgAccountsChannels));
    } catch (e) {
      next(e);
    }
  });

  router.delete('/organisation/:provider', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    const {
      params: { provider },
      user: {
        organisation: { id: organisationId },
      },
    } = req;
    try {
      logger.info(`Deleting org level channels from postcard service`);
      await postCardApiGateway.deleteOrgChannel(organisationId, provider);
      res.status(Status.OK).json(Success('Channel deleted successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.delete('/accounts/:accountId/:provider', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    const {
      params: { accountId, provider },
      user: {
        organisation: { id: organisationId },
      },
    } = req;
    try {
      logger.info(`Deleting org account level channels from postcard service`);
      await postCardApiGateway.deleteOrgAccountChannel(organisationId, accountId, provider);
      res.status(Status.OK).json(Success('Channel deleted successfully'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
