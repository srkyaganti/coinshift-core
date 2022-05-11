const { Router } = require('express');
const Status = require('http-status');
const container = require('src/container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authenticateMiddleware,
    userContextMiddleware,
  } = container.cradle;
  const { organisationAccountService, logger } = container.cradle;

  router.post('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`Organisation Account POST payload :: ${JSON.stringify(body)}`);
      await organisationAccountService.createOrganisationAccount(body);
      res.status(Status.CREATED).json(Success('Organisation Account Created successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const { body, params } = req;
      const { id: organisationAccountId } = params;
      logger.info(`Organisation Account PUT payload :: ${JSON.stringify(body)} for organisationAccountId :: ${organisationAccountId}`);
      await organisationAccountService.updateOrganisationAccount(body, organisationAccountId);
      res.status(Status.OK).json(Success('Organisation Account updated successfully'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
