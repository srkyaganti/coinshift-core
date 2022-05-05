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
  const { contactService, logger } = container.cradle;

  router.post('/bulk', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Bulk contact creation for payload: ${JSON.stringify(body)}`);
      await contactService.addContactsInBulk({ body, organisationId });
      res.status(Status.CREATED).json(Success('Bulk contacts created successfully'));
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
      logger.info(`Contact creation for payload: ${JSON.stringify(body)}`);
      await contactService.addContact({ ...body, organisationId });
      res.status(Status.CREATED).json(Success('Contacts created successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.put('/:contactId', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { contactId },
        user: {
          organisation: { id: organisationId },
        },
        body,
      } = req;
      logger.info(`Contact updation for payload: ${JSON.stringify(body)}`);
      await contactService.updateContact({ body, contactId, organisationId });
      res.status(Status.OK).json(Success('Contact is updated successfully'));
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
        query: searchParams,
      } = req;
      logger.info(`Requesting contact with organisationId: ${organisationId}`);
      const contacts = await contactService.getAllContactsByOrgId({ organisationId, searchParams });
      res.status(Status.OK).json(Success(contacts));
    } catch (e) {
      next(e);
    }
  });

  router.delete('/:contactId', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { contactId },
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Delete contact ${contactId}`);
      await contactService.updateContact({ body: { isActive: false }, contactId, organisationId });
      res.status(Status.OK).json(Success('Contact Deleted successfully'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
