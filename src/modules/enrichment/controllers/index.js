const { Router } = require('express');

const Status = require('http-status');
const container = require('src/container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success, Fail },
    logger,
    enrichmentService,
    userContextMiddleware,
    authenticateMiddleware,
    userAccountOrganisationService,
    contactService,
  } = container.cradle;

  router.post('/decode', authenticateMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`Decoding Transaction via Enrichment Service ${JSON.stringify(body)}`);

      const response = await enrichmentService.decode({ data: body });

      if (response.success) res.status(Status.OK).json(Success(response.data));
      else res.status(500).json(Fail(response.error));
    } catch (e) {
      next(e);
    }
  });

  router.post('/decode-enrich', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body, user } = req;
      logger.info(`Decoding and Enriching Transactions via Enrichment Service ${JSON.stringify(body)}`);

      const accounts = await userAccountOrganisationService.getAccountDetails({ user });

      const contacts = await contactService.getAllContactsByOrgId({ organisationId: user.organisation.id, searchParams: {} });
      const filteredContacts = contacts.rows.filter((contact) => contact.isActive && contact.address && contact.name);

      const response = await enrichmentService.decodeEnrich({ data: { ...body, accounts: accounts || [], contacts: filteredContacts } });

      if (response.success) res.status(Status.OK).json(Success(response.data));
      else res.status(500).json(Fail(response.error));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
