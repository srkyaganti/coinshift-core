const { Router } = require('express');
const Status = require('http-status');
const container = require('src/container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authenticateMiddleware,
    userContextMiddleware,
    clientMiddleware,
    organizationNetworkTokenService,
    nativeTokenUtilService,
    superTokenService,
  } = container.cradle;
  const { networkTokenService, logger } = container.cradle;

  router.post('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`NETWORK TOKEN POST payload :: ${JSON.stringify(body)}`);
      await networkTokenService.createNetworkToken(body);
      res.status(Status.CREATED).json(Success('Network Token created successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const { body, params } = req;
      const { id: networkTokenId } = params;
      logger.info(`NetworkToken PUT payload :: ${JSON.stringify(body)} for networkTokenId :: ${networkTokenId}`);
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
      logger.info(`Network Token GET By Paginationn`);
      const networkTokens = await networkTokenService.findAllPaginated({
        pageNo: parseInt(pageNo, 10),
        pageSize: parseInt(pageSize, 10),
      });
      res.status(Status.OK).json(Success(networkTokens));
    } catch (e) {
      next(e);
    }
  });

  router.get('/inactiveTokens', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { query, user } = req;
      const inactiveTokens = await networkTokenService.findInactiveTokens({ ...query, user });
      res.status(Status.OK).json(Success(inactiveTokens));
    } catch (e) {
      next(e);
    }
  });

  router.post('/validate', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      const inactiveTokens = await networkTokenService.validateToken(body);
      res.status(Status.OK).json(Success(inactiveTokens));
    } catch (e) {
      next(e);
    }
  });

  router.post('/organizationToken', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body, user } = req;
      const result = await organizationNetworkTokenService.createOrganisationNetworkToken({ data: body, user });
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.get('/active', clientMiddleware, async (req, res, next) => {
    try {
      const { networkId, tokens } = req.query;

      const result = await networkTokenService.findAllActiveTokensByNetworkId({ networkId, tokens });

      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.get('/onChainTokenDetails', async (req, res, next) => {
    try {
      const { query } = req;
      const result = await nativeTokenUtilService.getTokenInfo(query);
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.put('/:organisationTokenId', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        params: { organisationTokenId },
      } = req;
      const result = await organizationNetworkTokenService.updateOrganisationNetworkToken(body, organisationTokenId);
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.get('/superTokens/:networkId/underlyingTokens', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { networkId },
      } = req;
      const result = await superTokenService.getSuperTokenByNetworkId({ networkId });
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
