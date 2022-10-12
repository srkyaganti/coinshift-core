const { omit, difference, sortWith, ascend, prop } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define(
  'contactService',
  ({
    contactRepository,
    CustomError,
    transactionDecorator: { transaction },
    entityTaggingService,
    contactNetworkService,
    utils,
    logger,
    eventService,
    constants: { events, sequelizeSearch, ENTITY_NOT_FOUND, DUPLICATE_FOUND },
  }) => {
    const addContactsInBulk = async ({ body: contactsBody, organisationId, isV1Migration }) => {
      for (const contactBody of contactsBody) {
        contactBody.tagNames = (contactBody?.tagNames ?? []).filter((tag) => tag.trim().length > 0);
      }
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
      let contactInstancesObj = await contactRepository.findAllBy(['id', 'name', 'address', 'organisationId'], {
        address: Array.from(tagMap.keys()),
        organisationId,
      });
      contactInstancesObj = contactInstancesObj.map((contact) => contact.get({ plain: true }));
      const upsertContactBody = [];
      if (isV1Migration) {
        // bulkUpsert dont override name for migration
        for (const contact of contactsBody) {
          const contactsInstance = contactInstancesObj.find((entityId) => entityId.address === contact.address);
          if (!contactsInstance?.name) {
            upsertContactBody.push(contact);
          }
        }
      } else {
        upsertContactBody.push(...contactsBody);
      }
      const contactsInstances = await transaction(async () => {
        const bulkInstances = await contactRepository.bulkCreate(contactsBody);
        upsertContactBody.length > 0 && (await contactRepository.bulkUpdate(upsertContactBody));
        return bulkInstances;
      })();
      for (const [address, tagNames] of tagMap.entries()) {
        const contactsInstance = contactInstancesObj.filter((entityId) => entityId.address === address && entityId.organisationId === organisationId);
        if (contactsInstance.length) {
          entityTagIdMap.set([contactsInstance?.[0].id], tagNames);
        } else {
          const contactObj = contactsInstances.find(
            (contactInstance) => contactInstance.address === address && contactInstance.organisationId === organisationId
          );
          const entityId = contactObj.id;
          entityTagIdMap.set(entityId, tagNames);
        }
      }
      for (const [entityId, tagNames] of entityTagIdMap.entries()) {
        await entityTaggingService.addResourceTagging({ entityId, entityType: 'CONTACT', tagNames, validate: false, organisationId, isV1Migration });
      }
      // TODO :: Kamlesh please upload network id in contact network table
      // if (contactsBody.networkIds && contactsBody.networkIds.length) {
      //   await contactNetworkService.createOrUpdateContactNetworks(contactsBody.networkIds, Array.from(entityTagIdMap.keys()));
      // }
    };

    const addContact = async (body) => {
      const { tagIds, networkIds, address, organisationId } = body;
      const contactBody = omit(['tagIds', 'tagNames'], body);
      let contactInserted;
      let contactId;
      let contact = await contactRepository.findBy(['id', 'isActive'], { address, organisationId });
      if (!contact) {
        contactInserted = await contactRepository.create(contactBody);
        contactId = contactInserted.id;
      } else {
        contact = contact.get({ plain: true });
        if (contact.isActive) {
          throw new CustomError(DUPLICATE_FOUND.code, DUPLICATE_FOUND.status, 'Duplicate record');
        }
        contactId = contact.id;
        await contactRepository.update({ ...contactBody, isActive: true }, contact.id);
      }
      if (networkIds && networkIds.length) {
        await contactNetworkService.addOrUpdateContactNetworkMapping(networkIds, contactId);
      }
      await entityTaggingService.addResourceTaggingByIds(contactId, 'CONTACT', tagIds, organisationId);
    };

    const getAllContactsByOrgId = async ({ organisationId, searchParams }) => {
      const { contactSearch } = sequelizeSearch;
      searchParams.organisationId = organisationId;
      const sequelizeSearchParams = utils.generateSequelizeWhereObj(searchParams, contactSearch);
      const contacts = await contactRepository.findAndCountAll(['id', 'organisationId', 'name', 'email', 'address', 'isActive'], {
        ...sequelizeSearchParams,
        isActive: true,
      });
      const contactIds = contacts.rows.map((contact) => contact.id);
      const tagMap = await entityTaggingService.getResourceTagByEntityIds(contactIds);
      const contactNetwork = await contactNetworkService.getContactNetwork(contactIds);
      for (const [index, contact] of contacts.rows.entries()) {
        const contactPlainObj = contact.get({ plain: true });
        if (tagMap.has(contact.id)) {
          contactPlainObj.tags = tagMap.get(contact.id);
          const nameSort = sortWith([ascend(prop('label'))]);
          const sortedTags = nameSort(contactPlainObj.tags);
          contactPlainObj.tags = sortedTags;
        }
        if (contactNetwork.has(contact.id)) {
          const networkItems = contactNetwork.get(contact.id);
          if (networkItems.length) {
            contactPlainObj.networks = networkItems.map((item) => item.networkId);
          }
        }
        contacts.rows[index] = contactPlainObj;
      }
      return contacts;
    };

    const getContactById = (id) => contactRepository.findBy(['id', 'organisationId', 'name', 'email', 'address', 'isActive'], { id });

    const updateContact = async ({ body: data, contactId, organisationId }) => {
      const { tagIds, networkIds } = data;
      const contact = await getContactById(contactId);
      if (!contact) {
        logger.info(`Contact Id not exist`);
        throw new CustomError(ENTITY_NOT_FOUND.code, ENTITY_NOT_FOUND.status, `Contact not found`);
      }
      await contactRepository.update(data, contactId);

      if (tagIds) {
        await entityTaggingService.addResourceTaggingByIds(contactId, 'CONTACT', tagIds, organisationId);
      }
      if (networkIds) {
        await contactNetworkService.addOrUpdateContactNetworkMapping(networkIds, contactId);
      }
      const tagsMap = await entityTaggingService.getResourceTagByEntityIds(contactId);
      const tagsArr = [];
      if (tagsMap.size) {
        const allTags = Array.from(...tagsMap.values());
        for (const tag of allTags) {
          tagsArr.push(tag.value);
        }
      }
      if (tagsArr && tagIds) {
        const removedTagIds = difference(tagsArr, tagIds);
        if (removedTagIds) {
          await entityTaggingService.removeTag({ entityId: contactId, entityType: 'CONTACT', tagIds: removedTagIds });
        }
      }
    };

    const addContactEventHandler = async ({ data }) => {
      logger.info(`Add Contact Handler of length ${data.length}`);
      if (!Array.isArray(data)) {
        contactRepository.create(data);
      } else {
        await transaction(async () => {
          await contactRepository.bulkCreate(data);
          await contactRepository.bulkIsActiveUpdate(data);
        })();
      }
    };

    const getContactByWalletAddressAndOrgId = async ({ walletAddress, organisationId }) => {
      const contactMap = new Map();
      const contacts = await contactRepository.findAllBy(['name', 'email', 'address'], { address: walletAddress, organisationId });
      for (const contact of contacts) {
        contactMap.set(contact.address, { name: contact.name, email: contact.email });
      }
      return contactMap;
    };

    const getContactByAddressesAndOrgId = async ({ addresses, organisationId }) => {
      const contactMap = new Map();
      const contacts = await contactRepository.findAllBy(['id', 'name', 'email', 'address', 'isActive'], {
        address: addresses,
        organisationId,
      });
      for (const contact of contacts) {
        contactMap.set(contact.address, { id: contact.id, name: contact.name, email: contact.email });
      }
      return contactMap;
    };

    return {
      getContactByWalletAddressAndOrgId,
      addContactsInBulk,
      getAllContactsByOrgId,
      updateContact,
      getContactById,
      addContact,
      getContactByAddressesAndOrgId,
      addContactEventHandler: eventService.subscribeToAppEvent([events.ADD_CONTACT], addContactEventHandler),
    };
  }
);
