const { omit, difference } = require('ramda');
const { define } = require('src/containerHelper');
const tagService = require('../../tag/services/tagService');

module.exports = define(
  'contactService',
  ({ contactRepository, entityTaggingService, utils, logger, eventService, constants: { events, sequelizeSearch } }) => {
    const addContactsInBulk = async ({ body: contactsBody, organisationId }) => {
      contactsBody = contactsBody.map((contact) => ({ ...contact, isActive: true, organisationId }));
      const [tagMap, entityTagIdMap] = [new Map(), new Map()];
      for (const contact of contactsBody) {
        if (contact.tagNames) {
          if (!tagMap.has(contact.address)) {
            tagMap.set(contact.address, contact.tagNames);
          } else {
            tagMap.set(contact.address, [...tagMap.get(contact.address), ...contact.tagNames]);
          }
        }
      }
      const contactInstancesObj = await contactRepository.findAllBy(['id', 'address'], { address: Array.from(tagMap.keys()) });
      const contactsInstances = await contactRepository.bulkCreate(contactsBody);
      for (const [address, tagNames] of tagMap.entries()) {
        const contactsInstance = contactInstancesObj.filter((entityId) => entityId.address === address);
        if (contactsInstance.length) {
          entityTagIdMap.set([contactsInstance?.[0].id], tagNames);
        } else {
          const contactObj = contactsInstances.find((contactInstance) => contactInstance.address === address);
          const entityId = contactObj.id;
          entityTagIdMap.set(entityId, tagNames);
        }
      }
      for (const [entityId, tagNames] of entityTagIdMap.entries()) {
        await entityTaggingService.addResourceTagging({ entityId, entityType: 'CONTACT', tagNames, validate: false, organisationId });
      }
    };

    const addContact = async (body) => {
      const { tagIds, tagNames } = body;
      const contactBody = omit(['tagIds', 'tagNames'], body);
      const contactInserted = await contactRepository.create(contactBody);
      await entityTaggingService.addResourceTagging({ entityId: contactInserted.id, entityType: 'CONTACT', tagIds, tagNames });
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

    const updateContact = async ({ body: data, contactId, organisationId }) => {
      const { tagIds, tagNames } = data;
      const contact = await getContactById(contactId);
      await contactRepository.update(data, contactId);
      const tagsMap = await entityTaggingService.getResourceTagByEntityIds(contactId);
      const tagsArr = Array.from(Object.values(tagsMap));
      const removedTagIds = difference(tagsArr, tagIds);
      if (data.tagIds) {
        await entityTaggingService.addResourceTagging({
          entityId: contact.entityId,
          entityType: contact.entityType,
          tagIds: data.tagIds,
          tagNames,
          organisationId,
        });
      }
      if (removedTagIds) {
        await entityTaggingService.removeTag({ entityId: contact.entityId, entityType: contact.entityType, tagIds: removedTagIds });
      }
    };

    const addContactEventHandler = async ({ data }) => {
      logger.info(`Add Contact Handler`);
      if (!Array.isArray(data)) {
        contactRepository.create(data);
      } else {
        contactRepository.bulkCreate(data);
      }
    };

    return {
      addContactsInBulk,
      getAllContactsByOrgId,
      updateContact,
      getContactById,
      addContact,
      addContactEventHandler: eventService.subscribeToAppEvent([events.ADD_CONTACT], addContactEventHandler),
    };
  }
);
