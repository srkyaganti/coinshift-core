const { Router } = require('express');
const Status = require('http-status');
const container = require('src/container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authenticateMiddleware,
    userContextMiddleware,
    authorizationMiddleware,
  } = container.cradle;
  const { logger, whitelistService } = container.cradle;

  router.get('/', userContextMiddleware, async (req, res, next) => {
    try {
      const {
        query: { walletAddress },
      } = req;
      logger.info(`Predict user flow for wallet address :: ${walletAddress}`);
      const userFlow = await whitelistService.predictUserFlow({ data: { walletAddress } });
      res.status(Status.OK).json(Success(userFlow));
    } catch (e) {
      next(e);
    }
  });

  router.get('/list', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      logger.info(`All users listing`);
      const userList = await whitelistService.getWhitelistedUsers();
      res.status(Status.OK).json(Success(userList));
    } catch (e) {
      next(e);
    }
  });

  router.post('/', authenticateMiddleware, authorizationMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`Create whitelist invitation for wallet address :: ${body.walletAddress}`);
      await whitelistService.createWhitelistInvitation({ data: body });
      res.status(Status.OK).json(Success('Invitation accepted'));
    } catch (e) {
      next(e);
    }
  });

  router.patch('/', authenticateMiddleware, authorizationMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body: { walletAddresses },
      } = req;
      logger.info(`Approve whitelist request`);
      await whitelistService.approveRequest(walletAddresses);
      res.status(Status.OK).json(Success('All request approved'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
