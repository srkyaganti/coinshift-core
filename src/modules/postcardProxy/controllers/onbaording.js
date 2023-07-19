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
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Requesting bot authorization url for specific provider ${JSON.stringify(body)}`);
      const { accountId, channelProvider } = body;
      const result = await postCardApiGateway.requestBotAuthorizationURL({ organisationId, accountId, userId, channelProvider });
      if (result.status === 'SUCCESS') {
        res.status(Status.CREATED).json(result.data);
      } else {
        res.status(Status.INTERNAL_SERVER_ERROR).json(result.data);
      }
    } catch (e) {
      next(e);
    }
  });

  router.post('/approve-coinshift-bot', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      // note : no org-slut here.
      const {
        body,
        user: { id: userId },
      } = req;
      logger.info(`Approving coinshift bot to access specific provider channel ${JSON.stringify(body)}`);
      const { state, code } = body;
      const result = await postCardApiGateway.approveCoinshiftBot({ state, code, userId });

      if (result.status === 'SUCCESS') {
        res.status(Status.CREATED).json(result);
      } else {
        res.status(Status.INTERNAL_SERVER_ERROR).json(result.data);
      }
    } catch (e) {
      next(e);
    }
  });
  return router;
};
