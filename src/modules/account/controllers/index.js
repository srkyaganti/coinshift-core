const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authenticateMiddleware,
    userContextMiddleware,
    adminMiddleware,
    accountRepository,
  } = container.cradle;

  const { tokenBalanceService, logger } = container.cradle;

  router.get('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { query } = req;
      logger.info(`Get account balances for payload :: ${JSON.stringify(query)}`);
      const result = await tokenBalanceService.getAccountBalances(query);
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.get('/admin/', adminMiddleware, async (req, res, next) => {
    try {
      const accounts = await accountRepository.findAllBy(['accountAddress', 'networkId'], { isActive: true });
      return res.status(Status.OK).json(Success(accounts));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
