const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    tokenBalanceService,
    logger,
  } = container.cradle;

  router.get('/', async (req, res, next) => {
    try {
      const { query } = req;
      logger.info(
        `Get account balances for payload :: ${JSON.stringify(query)}`
      );
      const result = await tokenBalanceService.getAccountBalances(query);
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
