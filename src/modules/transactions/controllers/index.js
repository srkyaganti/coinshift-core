const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
  } = container.cradle;
  const { transactionsService, tokenPricesService, logger } = container.cradle;

  // TODO: implement methods below
  // create transaction
  // execute transaction
  // get transactions
  // get transaction
  // delete transaction

  router.get('/', async (req, res, next) => {
    try {
      transactionsService.prototype;
      logger.info(`Requesting token prices`);
      const result = await tokenPricesService.get();
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
