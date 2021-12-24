const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
  } = container.cradle;
  const { networkFeeService, logger } = container.cradle;

  router.get('/', async (req, res, next) => {
    try {
      const { networkType, networkId } = req.query;
      logger.info(
        `Requesting network fee of networkType: ${networkType}, networkId: ${networkId}`
      );
      const networkFee = await networkFeeService.getNetworkFee({
        networkType,
        networkId,
      });
      res.status(Status.OK).json(Success(networkFee));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
