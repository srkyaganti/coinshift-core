const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
  } = container.cradle;
  const { tokenPricesService, logger } = container.cradle;

  router.get('/', async (req, res, next) => {
    try {
      logger.info(`Requesting token prices`);
      const result = await tokenPricesService.getPrices();
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
