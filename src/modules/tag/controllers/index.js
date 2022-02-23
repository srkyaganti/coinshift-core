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
  const { tagService, entityTaggingService, logger } = container.cradle;

  router.post('/bulk', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body: { tags },
        user: {
          organization: { id: organizationId },
        },
      } = req;
      logger.info(`Create tags in bulk ${JSON.stringify(tags)}`);
      await tagService.createTags(tags, organizationId);
      res.status(Status.CREATED).json(Success('Tags created successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.get('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          organization: { id: organizationId },
        },
      } = req;
      logger.info(`Get all tags by organization id`);
      const tags = await tagService.getAllTags({ organizationId });
      res.status(Status.OK).json(Success(tags));
    } catch (e) {
      next(e);
    }
  });

  router.post('/entity/assign', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`Assign tags to resources`);
      await entityTaggingService.addResourceTagging(body);
      res.status(Status.CREATED).json(Success('Tags assigned successfully'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
