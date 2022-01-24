const { Router } = require('express');
const Status = require('http-status');
const container = require('src/container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authMiddleware,
    userContextMiddleware,
  } = container.cradle;
  const { networkTokenService, logger } = container.cradle;

  router.post(
    '/',
    authMiddleware,
    userContextMiddleware,
    async (req, res, next) => {
      try {
        const { body } = req;
        logger.info(`NETWORK TOKEN POST payload :: ${JSON.stringify(body)}`);
        await networkTokenService.createNetworkToken(body);
        res
          .status(Status.OK)
          .json(Success('Network Token created successfully'));
      } catch (e) {
        next(e);
      }
    }
  );

  router.put('/:id', async (req, res, next) => {
    try {
      const { body, params } = req;
      const { id: networkTokenId } = params;
      logger.info(
        `NetworkToken PUT payload :: ${JSON.stringify(
          body
        )} for networkTokenId :: ${networkTokenId}`
      );
      await networkTokenService.updateNetworkToken(body, networkTokenId);
      res.status(Status.OK).json(Success('Network Token updated successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.get('/', async (req, res, next) => {
    try {
      const { query } = req;
      const { pageNo, pageSize } = query;
      logger.info(`Network Token GET By Pagination`);
      const userDetails = await networkTokenService.findAllPaginated({
        pageNo: parseInt(pageNo, 10),
        pageSize: parseInt(pageSize, 10),
      });
      res.status(Status.OK).json(Success(userDetails));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
