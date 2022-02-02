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
  const { roleManagementService, logger } = container.cradle;

  router.post('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`Add role :: ${JSON.stringify(body)}`);
      const token = await roleManagementService.addRole(body);
      res.status(Status.OK).json(Success(token));
    } catch (e) {
      next(e);
    }
  });

  router.post('/permissions', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`Add permissions :: ${JSON.stringify(body)}`);
      const token = await roleManagementService.addPermissions(body);
      res.status(Status.OK).json(Success(token));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
