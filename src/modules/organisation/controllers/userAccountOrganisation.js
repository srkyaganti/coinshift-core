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
        user: { id: userId, walletAddress },
      } = req;
      logger.info(`Post organisation account payload :: ${JSON.stringify(body)}`);
      const callData = await userAccountOrganisationService.bulkCreateAccount({ body, userId, walletAddress });
      res.status(Status.CREATED).json(Success(callData));
    } catch (e) {
      next(e);
    }
  });

  router.get('/:ownerAddress', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { ownerAddress },
      } = req;
      const accountDetails = await gnosisApiService.getOwnerSafes({ owners: ownerAddress });
      res.status(Status.OK).json(Success(accountDetails));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
