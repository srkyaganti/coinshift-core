const { Router } = require('express');
const Status = require('http-status');
const container = require('src/container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
  } = container.cradle;
  const { logger, whitelistService } = container.cradle;

  router.get('/', async (req, res, next) => {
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

  router.post('/', async (req, res, next) => {
    try {
      const {
        query: { walletAddress },
      } = req;
      logger.info(`Create whitelist invitation for wallet address :: ${walletAddress}`);
      await whitelistService.createWhitelistInvitation({ data: { walletAddress } });
      res.status(Status.OK).json(Success('Invitation accepted'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
