const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
  } = container.cradle;
  const { accountService, logger } = container.cradle;

  router.post('/', async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`Post account payload :: ${JSON.stringify(body)}`);
      await accountService.createAccount(body);
      res.status(Status.OK).json(Success('Account created successfully'));
    } catch (e) {
      next(e);
    }
  });

  // TODO: Add update flow

  router.get('/', async (req, res, next) => {
    try {
      const { query } = req;
      const { accountAddress } = query;
      logger.info(`Get account by accountAddress :: ${accountAddress}`);
      const safeDetails = await accountService.findAccountByAccountAddress(
        accountAddress
      );
      res.status(Status.OK).json(Success(safeDetails));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
