const { bulkCreate, updateContact, create } = require('../validators/schemas/contact');

const MODULE = 'CONTACT';

module.exports = {
  post: {
    '/V1/contacts/bulk': { schema: bulkCreate, module: MODULE, action: 'BULK_INSERT_CONTACTS', description: 'Bulk Upload contacts' },
    '/V1/contacts': { schema: create, module: MODULE, action: 'INSERT_CONTACTS', description: 'Insert contact' },
  },
  put: {
    '/V1/contacts/:contactId': { schema: updateContact, module: MODULE, action: 'UPDATE_CONTACT', description: 'Update contact by contact ID' },
  },
  get: {
    '/V1/contacts': { module: MODULE, action: 'LIST_CONTACTS', description: 'List all contacts of given organisation' },
  },
  delete: {
    '/V1/contacts/:contactId': { module: MODULE, action: 'DELETE_CONTACT', description: 'Delete contact' },
  },
};
