const { omit, difference, sortWith, ascend, prop } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define(
  'contactService',
  ({
    contactRepository,
    CustomError,
    entityTaggingService,
    contactNetworkService,
    utils,
    logger,
    eventService,
    constants: { events, sequelizeSearch, ENTITY_NOT_FOUND },
  }) => {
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
      // TODO :: Kamlesh please upload network id in contact network table
    };

    const addContact = async (body) => {
      const { tagIds, tagNames, networkIds, address } = body;
      const contactBody = omit(['tagIds', 'tagNames'], body);
      let contactInserted;
      let contact = await contactRepository.findBy(['id'], { address, isActive: true });
      if (!contact) {
        contactInserted = await contactRepository.create(contactBody);
      } else {
        contact = contact.get({ plain: true });
        await contactRepository.update(contactBody, contact.id);
        if (networkIds && networkIds.length) {
          await _deActiveMultiContactNetwork(networkIds, contact.id);
        }
      }

      if (networkIds && networkIds.length) {
        await contactNetworkService.bulkContactNetwork(contactInserted.id, networkIds);
      }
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
      const contactNetwork = await contactNetworkService.getContactNetwork(contactIds);
      if (tagMap.size === 0) {
        return contacts;
      }
      for (const [index, contact] of contacts.rows.entries()) {
        const contactPlainObj = contact.get({ plain: true });
        if (tagMap.has(contact.id)) {
          contactPlainObj.tags = tagMap.get(contact.id);
          const nameSort = sortWith([ascend(prop('label'))]);
          const sortedTags = nameSort(contactPlainObj.tags);
          contactPlainObj.tags = sortedTags;
        }
        if (contactNetwork.has(contact.id)) {
          contactPlainObj.networks = contactNetwork.get(contact.id);
        }
        contacts.rows[index] = contactPlainObj;
      }
      return contacts;
    };

    const getContactById = (id) => contactRepository.findBy(['id', 'organisationId', 'name', 'email', 'address', 'isActive'], { id });

    const updateContact = async ({ body: data, contactId, organisationId }) => {
      const { tagIds, tagNames, addedNetworkIds, deletedNetworkIds } = data;
      const contact = await getContactById(contactId);
      if (!contact) {
        logger.info(`Contact Id not exist`);
        throw new CustomError(ENTITY_NOT_FOUND.code, ENTITY_NOT_FOUND.status, `Contact not found`);
      }
      await contactRepository.update(data, contactId);

      if (tagIds) {
        await entityTaggingService.addResourceTagging({
          entityId: contactId,
          entityType: 'CONTACT',
          tagIds,
          tagNames,
          organisationId,
          validate: false,
        });
      }

      if (addedNetworkIds && addedNetworkIds.length) {
        await contactNetworkService.bulkContactNetwork(contactId, addedNetworkIds);
      }

      if (deletedNetworkIds && deletedNetworkIds.length) {
        await _deActiveMultiContactNetwork(deletedNetworkIds, contactId);
      }

      const tagsMap = await entityTaggingService.getResourceTagByEntityIds(contactId);
      const tagsArr = [];
      if (tagsMap.size) {
        const allTags = Array.from(...tagsMap.values());
        for (const tag of allTags) {
          tagsArr.push(tag.value);
        }
      }
      const removedTagIds = difference(tagsArr, tagIds);
      if (removedTagIds) {
        await entityTaggingService.removeTag({ entityId: contactId, entityType: 'CONTACT', tagIds: removedTagIds });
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

    const _deActiveMultiContactNetwork = async (networkIds, contactId) => {
      for (const networkId of networkIds) {
        const data = {
          isActive: false,
        };
        await contactNetworkService.updateByWhereClause({ data, contactId, networkId });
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
