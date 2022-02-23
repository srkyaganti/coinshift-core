const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authenticateMiddleware,
    authorizationMiddleware,
    userContextMiddleware,
  } = container.cradle;
  const { roleManagementService, logger } = container.cradle;

  router.post('/', authenticateMiddleware, authorizationMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`Add role :: ${JSON.stringify(body)}`);
      const roles = await roleManagementService.addRole(body);
      res.status(Status.CREATED).json(Success(roles));
    } catch (e) {
      next(e);
    }
  });

  router.get('/', authenticateMiddleware, authorizationMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      const roles = await roleManagementService.getAllRoles(body);
      res.status(Status.OK).json(Success(roles));
    } catch (e) {
      next(e);
    }
  });

  router.post('/resources/bulk', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`Add Resources with actions :: ${JSON.stringify(body)}`);
      const resources = await roleManagementService.addResources(body);
      res.status(Status.CREATED).json(Success(resources));
    } catch (e) {
      next(e);
    }
  });

  router.get('/resources', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      logger.info(`Get All Resource`);
      const resources = await roleManagementService.getResources();
      res.status(Status.OK).json(Success(resources));
    } catch (e) {
      next(e);
    }
  });

  router.post('/:roleId/resources/assign', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { roleId },
        body: { resources },
      } = req;
      logger.info(`Assign resources to role`);
      await roleManagementService.assignResourceToRole({ roleId, resources });
      res.status(Status.CREATED).json(Success('Resources assign successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.get('/:roleId/resources/actions', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { roleId },
      } = req;
      logger.info(`Assign resources to role`);
      const resourcesActions = await roleManagementService.getAllResourcesOfGivenRole(roleId);
      res.status(Status.OK).json(Success(Array.from(resourcesActions.values())));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
