const { define } = require('src/containerHelper');

module.exports = define(
  'v1ContactMigrationService',
  ({ v1ApiService, contactService, v1MigrationRepository, logger, eventService, constants: { events, V1_MIGRATION } }) => {
    const _transformer = ({ contacts, organisationId }) => {
      logger.error(`data received from v1 for v1ContactMigrationService is ${JSON.stringify(contacts)}`);
      const contactArr = [];
      for (const contact of contacts) {
        let name = contact.data.firstName;
        contact.data.lastName && (name = `${name} ${contact.data.lastName}`);
        contactArr.push({ tagNames: [contact.departmentName], organisationId, name, email: '', address: contact.data.address, isActive: true });
      }
      return contactArr;
    };

    const syncContactsEventHandler = async ({ data }) => {
      const { account, networkId, user, migrationId, encryptionKey, ignoreStartStatus } = data;
      const { accountAddress } = account;
      const {
        organisation: { id: organisationId },
      } = user;
      !ignoreStartStatus && (await v1MigrationRepository.updateByWithHook({ contactMigration: V1_MIGRATION.STATUS.STARTED }, { id: migrationId }));
      try {
        const contacts = await v1ApiService.getV1Contacts({ accountAddress, networkId, encryptionKey });
        const transformedContacts = _transformer({ contacts, organisationId });
        await contactService.addContactsInBulk({ body: transformedContacts, organisationId, isV1Migration: true });
        await v1MigrationRepository.updateByWithHook({ contactMigration: V1_MIGRATION.STATUS.COMPLETED }, { id: migrationId });
      } catch (error) {
        console.log(error);
        logger.error(`Error while syncing v1 contacts`, error);
        await v1MigrationRepository.updateByWithHook({ contactMigration: V1_MIGRATION.STATUS.FAILED }, { id: migrationId });
      }
    };

    const syncContacts = async ({ account, networkId, user, migrationId, encryptionKey, ignoreStartStatus }) => {
      await eventService.publishAppEvent([events.V1_MIGRATION.CONTACT], { account, networkId, user, migrationId, encryptionKey, ignoreStartStatus });
    };

    return { syncContacts, syncContactsEventHandler: eventService.subscribeToAppEvent([events.V1_MIGRATION.CONTACT], syncContactsEventHandler) };
  }
);
