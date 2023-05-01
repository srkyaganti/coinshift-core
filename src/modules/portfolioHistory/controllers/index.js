const { Router } = require('express');

const Status = require('http-status');
const container = require('src/container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success, Fail },
    logger,
    portfolioHistoryService,
    userContextMiddleware,
    authenticateMiddleware,
  } = container.cradle;

  router.get('/list', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    const {
      user: {
        organisation: { id: organisationId },
      },
    } = req;
    try {
      logger.info(`Listing portfolio history `);
      const portfolioHistory = await portfolioHistoryService.listPortfolioHistoryRequests({ organisationId });
      res.status(Status.OK).json(Success(portfolioHistory));
    } catch (e) {
      next(e);
    }
  });

  router.get('/:jobId', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    const { jobId } = req.params;
    const {
      user: {
        organisation: { id: organisationId },
      },
    } = req;

    try {
      logger.info(`Getting portfolio history ${jobId}`);
      const portfolioHistory = await portfolioHistoryService.getPortfolioHistoryById({ organisationId, jobId });
      if (portfolioHistory.data) res.status(Status.OK).json(Success(portfolioHistory.data));
      else res.status(500).json(Fail(`Failed to get portfolio history for id ${jobId}`));
    } catch (e) {
      next(e);
    }
  });

  router.post('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: {
          id: userId,
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Creating new portfolio history ${JSON.stringify(body)}`);
      const portfolioHistory = await portfolioHistoryService.createPortfolioHistoryRequest({ data: body, organisationId, userId });
      res.status(Status.CREATED).json(Success(portfolioHistory));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
