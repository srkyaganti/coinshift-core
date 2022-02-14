const { define } = require('src/containerHelper');

module.exports = define('contactService', ({ contactRepository, logger, eventService, constants: { events } }) => {
  const addContacts = ({ body: contactsBody, organizationId }) => {
    contactsBody = contactsBody.map((contact) => ({ ...contact, isActive: true, organizationId }));
    contactRepository.bulkCreate(contactsBody);
  };

  const getAllContactsByOrgId = (data) => contactRepository.findAllBy(['id', 'organizationId', 'name', 'email', 'address', 'isActive'], data);

  const updateContact = ({ body: data, contactId }) => contactRepository.update(data, contactId);

  const addContactEventHandler = async ({ data }) => {
    logger.info(`Add Contact Handler`);
    if (!Array.isArray(data)) {
      contactRepository.create(data);
    } else {
      contactRepository.bulkCreate(data);
    }
  };

  return {
    addContacts,
    getAllContactsByOrgId,
    updateContact,
    addContactEventHandler: eventService.subscribeToAppEvent([events.ADD_CONTACT], addContactEventHandler),
  };
});
