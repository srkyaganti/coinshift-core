const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authMiddleware,
  } = container.cradle;
  const { userAccountOrganizationService, logger } = container.cradle;

  router.post('/bulk', authMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: { id: userId },
      } = req;
      logger.info(
        `Post organization account payload :: ${JSON.stringify(body)}`
      );
      const accountsCreated =
        await userAccountOrganizationService.bulkCreateAccount({
          body,
          userId,
        });
      res.status(Status.OK).json(Success(accountsCreated));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
