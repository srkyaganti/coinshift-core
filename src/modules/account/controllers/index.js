const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authMiddleware,
  } = container.cradle;
  const { accountService, userAccountOrganizationService, logger } =
    container.cradle;

  router.post('/', authMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: { id: userId },
      } = req;
      logger.info(`Post account payload :: ${JSON.stringify(body)}`);
      await userAccountOrganizationService.bulkCreateAccount(body);
      res.status(Status.OK).json(Success('Account created successfully'));
    } catch (e) {
      next(e);
    }
  });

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
