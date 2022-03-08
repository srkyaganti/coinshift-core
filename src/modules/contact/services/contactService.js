const { define } = require('src/containerHelper');

module.exports = define(
  'contactService',
  ({ contactRepository, entityTaggingService, utils, logger, eventService, constants: { events, sequelizeSearch } }) => {
    const addContacts = async ({ body: contactsBody, organisationId }) => {
      contactsBody = contactsBody.map((contact) => ({ ...contact, isActive: true, organisationId }));
      const [tagMap, entityTagMap] = [new Map(), new Map()];
      for (const contact of contactsBody) {
        tagMap.set(contact.address, contact.tags);
      }
      const contactsInstances = await contactRepository.bulkCreate(contactsBody);
      for (const [address, tags] of tagMap.entries()) {
        const entityId = contactsInstances
          .filter((contactsInstance) => contactsInstance.address === address)
          .map((contactsInstance) => contactsInstance.id);
        entityTagMap.set(entityId, tags);
      }
      console.log(entityTagMap);
      for (const [entityId, tags] of entityTagMap.entries()) {
        await entityTaggingService.addResourceTagging({ entityId, entityType: 'CONTACT', tags, validate: false });
      }
    };

    const getAllContactsByOrgId = async ({ organisationId, searchParams }) => {
      const { contactSearch } = sequelizeSearch;
      searchParams.organisationId = organisationId;
      const sequelizeSearchParams = utils.generateSequelizeWhereObj(searchParams, contactSearch);
      const contacts = await contactRepository.findAndCountAll(
        ['id', 'organisationId', 'name', 'email', 'address', 'isActive'],
        sequelizeSearchParams
      );
      const contactIds = contacts.rows.map((contact) => contact.id);
      const tagMap = await entityTaggingService.getResourceTagByEntityIds(contactIds);
      if (tagMap.size === 0) {
        return contacts;
      }
      for (const [index, contact] of contacts.rows.entries()) {
        const contactPlainObj = contact.get({ plain: true });
        if (tagMap.has(contact.id)) {
          contactPlainObj.tag = tagMap.get(contact.id);
        }
        contacts.rows[index] = contactPlainObj;
      }
      return contacts;
    };

    const getContactById = (id) => contactRepository.findBy(['id', 'organisationId', 'name', 'email', 'address', 'isActive'], { id });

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
      getContactById,
      addContactEventHandler: eventService.subscribeToAppEvent([events.ADD_CONTACT], addContactEventHandler),
    };
  }
);
