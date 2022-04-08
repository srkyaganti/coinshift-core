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
        body,
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Create tags in bulk ${JSON.stringify(body)}`);
      await tagService.createTags(body, organisationId);
      res.status(Status.CREATED).json(Success('Tags created successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.post('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Create tag ${JSON.stringify(body)}`);
      const tag = await tagService.createTag(body, organisationId);
      res.status(Status.CREATED).json(Success(tag));
    } catch (e) {
      next(e);
    }
  });

  router.put('/:tagId', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        params: { tagId },
      } = req;
      logger.info(`Update tag ${JSON.stringify(body)}`);
      await tagService.updateTag(body, tagId);
      res.status(Status.CREATED).json(Success('Tag updated successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.get('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          organisation: { id: organisationId },
        },
        query: { entityType },
      } = req;
      logger.info(`Get all tags by organisation id`);
      const tags = await tagService.getAllTags({ organisationId, entityType });
      res.status(Status.OK).json(Success(tags));
    } catch (e) {
      next(e);
    }
  });

  router.get('/list', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          organisation: { id: organisationId },
        },
        query: { entityType, tagStatus },
      } = req;
      logger.info(`Get all tags by organisation id`);
      const tags = await tagService.listAllTags({ organisationId, entityType, tagStatus });
      res.status(Status.OK).json(Success(tags));
    } catch (e) {
      next(e);
    }
  });

  router.post('/entity/assign', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`Assign tags to resources`);
      await entityTaggingService.addResourceTagging({ ...body, validate: true });
      res.status(Status.CREATED).json(Success('Tags assigned successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.delete('/entity/remove', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`Remove tags from resources`);
      await entityTaggingService.removeTag(body);
      res.status(Status.CREATED).json(Success('Tags removed successfully'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
