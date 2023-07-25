const { Router } = require('express');

const Status = require('http-status');
const container = require('src/container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success, Fail },
    logger,
    postCardApiGateway,
    userContextMiddleware,
    authenticateMiddleware,
  } = container.cradle;
  router.post('/request-url', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: {
          id: userId,
          organisation: { id: organisationId, slug },
        },
      } = req;
      const { accountId, provider } = body;
      const result = await postCardApiGateway.requestBotAuthorizationURL({ organisationId, accountId, userId, provider, slug });
      res.status(Status.CREATED).json(Success({ url: result }));
    } catch (e) {
      next(e);
    }
  });

  router.post('/approve-coinshift-bot', async (req, res, next) => {
    try {
      const { body } = req;
      const { state, code, channelProvider } = body;
      const result = await postCardApiGateway.approveCoinshiftBot({ state, code, provider: channelProvider });
      res.status(Status.CREATED).json(Success(result));
    } catch (e) {
      next(e);
    }
  });
  return router;
};
