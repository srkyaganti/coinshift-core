const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
  } = container.cradle;
  const { organizationService, userAccountOrganizationService, logger } =
    container.cradle;

  router.post('/', async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`Post Organization payload :: ${JSON.stringify(body)}`);
      await organizationService.createOrganization(body);
      res.status(Status.OK).json(Success('Organization created successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.get('/:organizationId', async (req, res, next) => {
    try {
      const { params } = req;
      const { organizationId } = params;
      logger.info(`Get Organization by organizationId :: ${organizationId}`);
      const organizationDetails =
        await organizationService.findOrganizationByOrganizationId(
          organizationId
        );
      res.status(Status.OK).json(Success(organizationDetails));
    } catch (e) {
      next(e);
    }
  });

  router.post('/:organizationId/bulk', async (req, res, next) => {
    try {
      const { body, params } = req;
      const { organizationId } = params;
      logger.info(`Get Organization by organizationId :: ${organizationId}`);
      await userAccountOrganizationService.bulkCreate({
        organizationId,
        ...body,
      });
      res.status(Status.OK).json(Success('Bulk Accounts created with owners'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
