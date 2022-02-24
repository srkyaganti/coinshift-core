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
  const { userAccountOrganisationService, logger } = container.cradle;

  router.post('/bulk', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: { id: userId, walletAddress },
      } = req;
      logger.info(`Post organisation account payload :: ${JSON.stringify(body)}`);
      await userAccountOrganisationService.bulkCreateAccount({
        body,
        userId,
        walletAddress,
      });
      res.status(Status.CREATED).json(Success('Bulk Account Created successfully'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
