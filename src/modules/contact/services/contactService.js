const { define } = require('src/containerHelper');

module.exports = define(
  'contactService',
  ({ contactRepository, entityTaggingService, utils, logger, eventService, constants: { events, sequelizeSearch } }) => {
    const addContacts = async ({ body: contactsBody, organisationId }) => {
      contactsBody = contactsBody.map((contact) => ({ ...contact, isActive: true, organisationId }));
      const [tagMap, entityTagIdMap] = [new Map(), new Map()];
      for (const contact of contactsBody) {
        if (contact.tagIds) {
          tagMap.set(contact.address, contact.tagIds);
        }
      }
      const contactsInstances = await contactRepository.bulkCreate(contactsBody);
      for (const [address, tagId] of tagMap.entries()) {
        const entityId = contactsInstances
          .filter((contactsInstance) => contactsInstance.address === address)
          .map((contactsInstance) => contactsInstance.id);
        if (!entityTagIdMap.has(entityId)) {
          entityTagIdMap.set(entityId, [tagId]);
        } else {
          const tagIds = entityTagIdMap.get(entityId);
          tagIds.push(tagId);
          entityTagIdMap.set(entityId, tagIds);
        }
      }
      for (const [entityId, tagIds] of entityTagIdMap.entries()) {
        await entityTaggingService.addResourceTagging({ entityId, entityType: 'CONTACT', tagIds, validate: false });
      }
    };

    const getAllContactsByOrgId = async ({ organisationId, searchParams }) => {
      const { contactSearch } = sequelizeSearch;
      searchParams.organisationId = organisationId;
      const sequelizeSearchParams = utils.generateSequelizeWhereObj(searchParams, contactSearch);
      const contacts = await contactRepository.findAndCountAll(['id', 'organisationId', 'name', 'email', 'address', 'isActive'], {
        ...sequelizeSearchParams,
        isActive: 1,
      });
      const contactIds = contacts.rows.map((contact) => contact.id);
      const tagMap = await entityTaggingService.getResourceTagByEntityIds(contactIds);
      if (tagMap.size === 0) {
        return contacts;
      }
      for (const [index, contact] of contacts.rows.entries()) {
        const contactPlainObj = contact.get({ plain: true });
        if (tagMap.has(contact.id)) {
          contactPlainObj.tags = tagMap.get(contact.id);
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
