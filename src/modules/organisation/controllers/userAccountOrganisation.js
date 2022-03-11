const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authenticateMiddleware,
    userContextMiddleware,
  } = container.cradle;
  const { userAccountOrganisationService, gnosisApiService, logger } = container.cradle;

  router.post('/bulk', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: {
          id: userId,
          walletAddress,
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Post organisation account payload :: ${JSON.stringify(body)}`);
      const callData = await userAccountOrganisationService.bulkCreateAccount({ body, userId, walletAddress, organisationId });
      res.status(Status.CREATED).json(Success(callData));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
