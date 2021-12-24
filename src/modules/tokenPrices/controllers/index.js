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
      const { networkType, networkId } = req.query;
      logger.info(
        `Requesting token prices for networkType: ${networkType}, networkId: ${networkId}`
      );
      const result = await tokenPricesService.get({ networkType, networkId });
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
