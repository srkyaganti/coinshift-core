const { define } = require('src/containerHelper');

module.exports = define('contactService', ({ contactRepository }) => {
  const addContacts = ({ body: contactsBody, organizationId }) => {
    contactsBody = contactsBody.map((contact) => ({ ...contact, isActive: true, organizationId }));
    contactRepository.bulkCreate(contactsBody);
  };

  const getAllContactsByOrgId = (data) => contactRepository.findAllBy(['id', 'organizationId', 'name', 'email', 'address', 'isActive'], data);

  const updateContact = ({ body: data, contactId }) => contactRepository.update(data, contactId);

  return {
    addContacts,
    getAllContactsByOrgId,
    updateContact,
  };
});
