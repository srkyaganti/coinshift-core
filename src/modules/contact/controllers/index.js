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
          organization: { id: organizationId },
        },
      } = req;
      logger.info(`Requesting contact creation for payload: ${JSON.stringify(body)}`);
      await contactService.addContacts({ body, organizationId });
      res.status(Status.CREATED).json(Success('Bulk contacts created successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.put('/:contactId', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { contactId },
        body,
      } = req;
      logger.info(`Requesting contact updation for payload: ${JSON.stringify(body)}`);
      await contactService.updateContact({ body, contactId });
      res.status(Status.OK).json(Success('Contact is updated successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.get('/:organizationId', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          organization: { id: organizationId },
        },
      } = req;
      logger.info(`Requesting contact with organizationId: ${organizationId}`);
      const contacts = await contactService.getAllContactsByOrgId({ organizationId });
      res.status(Status.OK).json(Success(contacts));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
